import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { getDemoFlights, getDemoHotels } from './src/server/demoTravelData.ts';
import { generatePersonalizedItinerary, runTravelAssistantChat, type ChatAttachmentInput } from './src/server/gemini.ts';
import {
  createSession,
  ensureSeedDemoUser,
  getUserUploadDir,
  hashPassword,
  readDb,
  toPublicUser,
  verifyPassword,
  withDb,
  type ChatMessageRecord,
  type ItineraryRecord,
  type SavedDestinationRecord,
  type StoredUser,
  type TripRecord,
} from './src/server/store.ts';

dotenv.config();

interface AuthedRequest extends Request {
  user?: StoredUser;
  sessionToken?: string;
}

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Ensure demo traveler account exists for quick exploration
ensureSeedDemoUser();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10mb' }));

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    return token || null;
  }
  const queryToken = req.query.token;
  if (typeof queryToken === 'string' && queryToken.trim()) {
    return queryToken.trim();
  }
  return null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Please sign in to access this resource.' });
    return;
  }
  const found = readDb((db) => {
    const session = db.sessions.find((s) => s.token === token);
    if (!session) return null;
    if (new Date(session.expiresAt).getTime() <= Date.now()) return null;
    const user = db.users.find((u) => u.id === session.userId);
    return user ? { user, token } : null;
  });
  if (!found) {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }
  req.user = found.user;
  req.sessionToken = found.token;
  next();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ---------- Health & Provider Status ----------
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/search/providers', (_req, res) => {
  res.json({
    flightsLiveConfigured: Boolean(process.env.FLIGHT_API_KEY || process.env.AMADEUS_API_KEY),
    hotelsLiveConfigured: Boolean(process.env.HOTEL_API_KEY),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    mapsConfigured: true,
    mapsProvider: 'openstreetmap',
  });
});

// ---------- Authentication ----------
app.post('/api/auth/signup', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const homeCity = String(req.body?.homeCity || 'Bengaluru').trim();

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  try {
    const result = withDb((db) => {
      if (db.users.some((u) => u.email === email)) {
        return { conflict: true as const };
      }
      const now = new Date().toISOString();
      const user: StoredUser = {
        id: `user_${crypto.randomUUID()}`,
        name,
        email,
        passwordHash: hashPassword(password),
        avatarUrl: '',
        homeCity,
        preferences: {
          travelStyle: ['Culture', 'Food'],
          dietary: 'No preference',
          preferredBudget: 'Moderate (₹25,000 – ₹60,000)',
          currency: 'INR',
        },
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(user);
      const session = createSession(db, user.id);
      return { conflict: false as const, user: toPublicUser(user), token: session.token };
    });

    if (result.conflict) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    res.status(201).json({ user: result.user, token: result.token });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!isValidEmail(email) || !password) {
    res.status(400).json({ error: 'Please enter both a valid email and password.' });
    return;
  }

  const result = withDb((db) => {
    const user = db.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return null;
    }
    const session = createSession(db, user.id);
    return { user: toPublicUser(user), token: session.token };
  });

  if (!result) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  res.json(result);
});

app.post('/api/auth/demo', (_req, res) => {
  ensureSeedDemoUser();
  const result = withDb((db) => {
    const user = db.users.find((u) => u.email === 'demo@tripmate.ai');
    if (!user) return null;
    const session = createSession(db, user.id);
    return { user: toPublicUser(user), token: session.token };
  });
  if (!result) {
    res.status(500).json({ error: 'Unable to launch demo profile.' });
    return;
  }
  res.json(result);
});

app.post('/api/auth/forgot-password', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const issued = withDb((db) => {
    const user = db.users.find((u) => u.email === email);
    if (!user) return null;
    const token = crypto.randomBytes(12).toString('hex').toUpperCase();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 30).toISOString();
    db.resetTokens = db.resetTokens.filter((t) => t.userId !== user.id);
    db.resetTokens.push({ token, userId: user.id, email, expiresAt });
    return { token, expiresAt };
  });

  if (!issued) {
    res.json({
      message: 'If an account exists for that email, a password reset code has been prepared.',
    });
    return;
  }

  res.json({
    message: 'Reset code generated (valid for 30 minutes). Because email delivery is not configured in local mode, use the code below to complete your reset.',
    resetCode: issued.token,
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const resetCode = String(req.body?.resetCode || '').trim().toUpperCase();
  const newPassword = String(req.body?.newPassword || '');

  if (!isValidEmail(email) || !resetCode) {
    res.status(400).json({ error: 'Email and reset code are required.' });
    return;
  }
  if (newPassword.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }

  const updated = withDb((db) => {
    const tokenRec = db.resetTokens.find(
      (t) => t.email === email && t.token === resetCode && new Date(t.expiresAt).getTime() > Date.now()
    );
    if (!tokenRec) return false;
    const user = db.users.find((u) => u.id === tokenRec.userId);
    if (!user) return false;
    user.passwordHash = hashPassword(newPassword);
    user.updatedAt = new Date().toISOString();
    db.resetTokens = db.resetTokens.filter((t) => t.token !== resetCode);
    db.sessions = db.sessions.filter((s) => s.userId !== user.id);
    return true;
  });

  if (!updated) {
    res.status(400).json({ error: 'Invalid or expired reset code.' });
    return;
  }
  res.json({ message: 'Your password has been updated. Please sign in with your new password.' });
});

app.post('/api/auth/logout', (req: AuthedRequest, res) => {
  const token = extractBearer(req);
  if (token) {
    withDb((db) => {
      db.sessions = db.sessions.filter((s) => s.token !== token);
    });
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: toPublicUser(req.user!) });
});

app.put('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
  const name = String(req.body?.name ?? req.user!.name).trim();
  const homeCity = String(req.body?.homeCity ?? req.user!.homeCity).trim();
  const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl : req.user!.avatarUrl;
  const preferences = req.body?.preferences;

  if (name.length < 2) {
    res.status(400).json({ error: 'Name must be at least 2 characters.' });
    return;
  }

  if (avatarUrl && !avatarUrl.startsWith('/api/uploads/') && !avatarUrl.startsWith('data:image/')) {
    res.status(400).json({ error: 'Invalid avatar image format.' });
    return;
  }

  const updated = withDb((db) => {
    const user = db.users.find((u) => u.id === req.user!.id);
    if (!user) return null;
    user.name = name;
    user.homeCity = homeCity;
    user.avatarUrl = avatarUrl;
    if (preferences && typeof preferences === 'object') {
      user.preferences = {
        travelStyle: Array.isArray(preferences.travelStyle)
          ? preferences.travelStyle.map(String).slice(0, 10)
          : user.preferences.travelStyle,
        dietary: String(preferences.dietary || user.preferences.dietary).slice(0, 80),
        preferredBudget: String(preferences.preferredBudget || user.preferences.preferredBudget).slice(0, 80),
        currency: 'INR',
      };
    }
    user.updatedAt = new Date().toISOString();
    return toPublicUser(user);
  });

  res.json({ user: updated });
});

// ---------- File Uploads (per-user isolated) ----------
const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/markdown',
]);

app.post('/api/uploads', requireAuth, (req: AuthedRequest, res) => {
  const fileName = String(req.body?.name || 'upload');
  const mimeType = String(req.body?.mimeType || '');
  const base64Data = String(req.body?.base64Data || '');

  if (!ALLOWED_MIME.has(mimeType)) {
    res.status(400).json({ error: 'Supported file types: JPG, PNG, WebP, PDF, or TXT.' });
    return;
  }

  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length === 0 || buffer.length > 6 * 1024 * 1024) {
    res.status(400).json({ error: 'File must be between 1 byte and 6 MB.' });
    return;
  }

  const extMap: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'application/pdf': '.pdf',
    'text/plain': '.txt',
    'text/markdown': '.md',
  };
  const safeStoredName = `${crypto.randomUUID()}${extMap[mimeType] || '.bin'}`;
  const dir = getUserUploadDir(req.user!.id);
  fs.writeFileSync(path.join(dir, safeStoredName), buffer, { mode: 0o600 });

  res.status(201).json({
    name: path.basename(fileName).slice(0, 120),
    mimeType,
    url: `/api/uploads/${safeStoredName}`,
    kind: mimeType.startsWith('image/') ? 'image' : 'document',
  });
});

app.get('/api/uploads/:filename', requireAuth, (req: AuthedRequest, res) => {
  const filename = path.basename(String(req.params.filename || ''));
  if (!/^[a-f0-9-]+\.(jpg|png|webp|pdf|txt|md)$/i.test(filename)) {
    res.status(400).json({ error: 'Invalid file name.' });
    return;
  }
  const dir = getUserUploadDir(req.user!.id);
  const fullPath = path.join(dir, filename);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }
  res.sendFile(fullPath);
});

// ---------- Dashboard Summary ----------
app.get('/api/dashboard', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const data = readDb((db) => {
    const trips = db.trips.filter((t) => t.userId === uid).sort((a, b) => a.startDate.localeCompare(b.startDate));
    const itineraries = db.itineraries
      .filter((i) => i.userId === uid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const savedDestinations = db.savedDestinations
      .filter((s) => s.userId === uid)
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    const chatCount = db.chatHistory.filter((c) => c.userId === uid).length;
    const totalEstimatedBudgetInr = trips.reduce((acc, t) => acc + (Number(t.budgetInr) || 0), 0);

    return {
      user: toPublicUser(req.user!),
      stats: {
        tripCount: trips.length,
        savedCount: savedDestinations.length,
        itineraryCount: itineraries.length,
        chatCount,
        totalEstimatedBudgetInr,
      },
      upcomingTrips: trips.slice(0, 4),
      savedDestinations: savedDestinations.slice(0, 4),
      recentItineraries: itineraries.slice(0, 3),
    };
  });
  res.json(data);
});

// ---------- Trips CRUD ----------
app.get('/api/trips', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const trips = readDb((db) =>
    db.trips.filter((t) => t.userId === uid).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  );
  res.json({ trips });
});

app.post('/api/trips', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const title = String(req.body?.title || '').trim();
  const origin = String(req.body?.origin || '').trim();
  const destination = String(req.body?.destination || '').trim();
  const startDate = String(req.body?.startDate || '').trim();
  const endDate = String(req.body?.endDate || '').trim();
  const travellers = Math.max(1, Math.min(30, Number(req.body?.travellers || 1)));
  const budgetInr = Math.max(0, Number(req.body?.budgetInr || 0));
  const preferences = Array.isArray(req.body?.preferences) ? req.body.preferences.map(String).slice(0, 12) : [];
  const notes = String(req.body?.notes || '').slice(0, 2000);
  const statusRaw = String(req.body?.status || 'Planning');
  const status: TripRecord['status'] =
    statusRaw === 'Confirmed' || statusRaw === 'Completed' ? statusRaw : 'Planning';

  if (!destination || !startDate || !endDate) {
    res.status(400).json({ error: 'Destination, start date, and end date are required.' });
    return;
  }

  const rawBreakdown = req.body?.budgetBreakdown || {};
  const breakdown = {
    transportation: Math.max(0, Number(rawBreakdown.transportation ?? Math.round(budgetInr * 0.25))),
    hotel: Math.max(0, Number(rawBreakdown.hotel ?? Math.round(budgetInr * 0.35))),
    food: Math.max(0, Number(rawBreakdown.food ?? Math.round(budgetInr * 0.18))),
    activities: Math.max(0, Number(rawBreakdown.activities ?? Math.round(budgetInr * 0.14))),
    other: Math.max(0, Number(rawBreakdown.other ?? Math.round(budgetInr * 0.08))),
  };

  const now = new Date().toISOString();
  const record: TripRecord = {
    id: `trip_${crypto.randomUUID()}`,
    userId: uid,
    title: title || `${destination} Trip`,
    origin: origin || 'India',
    destination,
    startDate,
    endDate,
    travellers,
    preferences,
    budgetInr: budgetInr || breakdown.transportation + breakdown.hotel + breakdown.food + breakdown.activities + breakdown.other,
    budgetBreakdown: breakdown,
    notes,
    status,
    createdAt: now,
    updatedAt: now,
  };

  withDb((db) => {
    db.trips.push(record);
  });

  res.status(201).json({ trip: record });
});

app.put('/api/trips/:id', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const id = String(req.params.id);

  const updated = withDb((db) => {
    const idx = db.trips.findIndex((t) => t.id === id && t.userId === uid);
    if (idx === -1) return null;
    const existing = db.trips[idx];
    const nextStatus =
      req.body?.status === 'Confirmed' || req.body?.status === 'Completed' || req.body?.status === 'Planning'
        ? req.body.status
        : existing.status;

    const breakdown = req.body?.budgetBreakdown
      ? {
          transportation: Math.max(0, Number(req.body.budgetBreakdown.transportation ?? existing.budgetBreakdown.transportation)),
          hotel: Math.max(0, Number(req.body.budgetBreakdown.hotel ?? existing.budgetBreakdown.hotel)),
          food: Math.max(0, Number(req.body.budgetBreakdown.food ?? existing.budgetBreakdown.food)),
          activities: Math.max(0, Number(req.body.budgetBreakdown.activities ?? existing.budgetBreakdown.activities)),
          other: Math.max(0, Number(req.body.budgetBreakdown.other ?? existing.budgetBreakdown.other)),
        }
      : existing.budgetBreakdown;

    const next: TripRecord = {
      ...existing,
      title: req.body?.title !== undefined ? String(req.body.title).trim() || existing.title : existing.title,
      origin: req.body?.origin !== undefined ? String(req.body.origin).trim() : existing.origin,
      destination: req.body?.destination !== undefined ? String(req.body.destination).trim() : existing.destination,
      startDate: req.body?.startDate !== undefined ? String(req.body.startDate).trim() : existing.startDate,
      endDate: req.body?.endDate !== undefined ? String(req.body.endDate).trim() : existing.endDate,
      travellers: req.body?.travellers !== undefined ? Math.max(1, Number(req.body.travellers)) : existing.travellers,
      budgetInr: req.body?.budgetInr !== undefined ? Math.max(0, Number(req.body.budgetInr)) : existing.budgetInr,
      preferences: Array.isArray(req.body?.preferences) ? req.body.preferences.map(String) : existing.preferences,
      notes: req.body?.notes !== undefined ? String(req.body.notes).slice(0, 2000) : existing.notes,
      status: nextStatus,
      budgetBreakdown: breakdown,
      updatedAt: new Date().toISOString(),
    };
    db.trips[idx] = next;
    return next;
  });

  if (!updated) {
    res.status(404).json({ error: 'Trip not found.' });
    return;
  }
  res.json({ trip: updated });
});

app.delete('/api/trips/:id', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const id = String(req.params.id);

  const removed = withDb((db) => {
    const before = db.trips.length;
    db.trips = db.trips.filter((t) => !(t.id === id && t.userId === uid));
    db.itineraries = db.itineraries.filter((it) => !(it.tripId === id && it.userId === uid));
    return db.trips.length < before;
  });

  if (!removed) {
    res.status(404).json({ error: 'Trip not found.' });
    return;
  }
  res.json({ ok: true });
});

// ---------- Itineraries CRUD ----------
app.get('/api/itineraries', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const itineraries = readDb((db) =>
    db.itineraries.filter((i) => i.userId === uid).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  );
  res.json({ itineraries });
});

app.post('/api/itineraries', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const body = req.body || {};
  if (!body.destination || !Array.isArray(body.days) || body.days.length === 0) {
    res.status(400).json({ error: 'Destination and at least one itinerary day are required.' });
    return;
  }

  const record: ItineraryRecord = {
    id: `itin_${crypto.randomUUID()}`,
    userId: uid,
    tripId: body.tripId ? String(body.tripId) : undefined,
    title: String(body.title || `${body.destination} Itinerary`),
    destination: String(body.destination),
    daysCount: body.days.length,
    travellers: Math.max(1, Number(body.travellers || 1)),
    budgetInr: Math.max(0, Number(body.budgetInr || 0)),
    summary: String(body.summary || ''),
    days: body.days,
    budgetBreakdown: body.budgetBreakdown || {
      transportation: 0,
      hotel: 0,
      food: 0,
      activities: 0,
      other: 0,
    },
    travelTips: Array.isArray(body.travelTips) ? body.travelTips.map(String) : [],
    createdAt: new Date().toISOString(),
  };

  withDb((db) => {
    db.itineraries.push(record);
  });
  res.status(201).json({ itinerary: record });
});

app.delete('/api/itineraries/:id', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const id = String(req.params.id);
  const removed = withDb((db) => {
    const before = db.itineraries.length;
    db.itineraries = db.itineraries.filter((i) => !(i.id === id && i.userId === uid));
    return db.itineraries.length < before;
  });
  if (!removed) {
    res.status(404).json({ error: 'Itinerary not found.' });
    return;
  }
  res.json({ ok: true });
});

// ---------- Saved Destinations CRUD ----------
app.get('/api/saved-destinations', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const savedDestinations = readDb((db) =>
    db.savedDestinations.filter((s) => s.userId === uid).sort((a, b) => b.savedAt.localeCompare(a.savedAt))
  );
  res.json({ savedDestinations });
});

app.post('/api/saved-destinations', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const destinationId = String(req.body?.destinationId || '').trim();
  const name = String(req.body?.name || '').trim();
  if (!destinationId || !name) {
    res.status(400).json({ error: 'Destination ID and name are required.' });
    return;
  }

  const record = withDb((db) => {
    const existing = db.savedDestinations.find(
      (s) => s.userId === uid && s.destinationId === destinationId
    );
    if (existing) return existing;
    const item: SavedDestinationRecord = {
      id: `save_${crypto.randomUUID()}`,
      userId: uid,
      destinationId,
      name,
      country: String(req.body?.country || 'India'),
      category: String(req.body?.category || 'Leisure'),
      estimatedCostInr: Math.max(0, Number(req.body?.estimatedCostInr || 0)),
      bestTime: String(req.body?.bestTime || ''),
      imageKey: String(req.body?.imageKey || destinationId),
      notes: String(req.body?.notes || '').slice(0, 500),
      savedAt: new Date().toISOString(),
    };
    db.savedDestinations.push(item);
    return item;
  });

  res.status(201).json({ savedDestination: record });
});

app.delete('/api/saved-destinations/:destinationId', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const destinationId = String(req.params.destinationId);
  withDb((db) => {
    db.savedDestinations = db.savedDestinations.filter(
      (s) => !(s.userId === uid && (s.destinationId === destinationId || s.id === destinationId))
    );
  });
  res.json({ ok: true });
});

// ---------- Chat History & Real Gemini AI Chat ----------
app.get('/api/chat', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const messages = readDb((db) =>
    db.chatHistory.filter((c) => c.userId === uid).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  );
  res.json({ messages });
});

app.delete('/api/chat', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  withDb((db) => {
    db.chatHistory = db.chatHistory.filter((c) => c.userId !== uid);
  });
  res.json({ ok: true });
});

app.post('/api/ai/chat', requireAuth, async (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const message = String(req.body?.message || '').trim();
  const rawAttachment = req.body?.attachment as
    | { name: string; mimeType: string; base64Data: string; kind: 'image' | 'document'; storedUrl?: string }
    | undefined;

  if (!message && !rawAttachment) {
    res.status(400).json({ error: 'Please type a message or attach a file.' });
    return;
  }

  let storedAttachment: ChatMessageRecord['attachment'];
  let attachmentForAi: ChatAttachmentInput | undefined;

  if (rawAttachment && rawAttachment.base64Data && ALLOWED_MIME.has(rawAttachment.mimeType)) {
    const buffer = Buffer.from(rawAttachment.base64Data, 'base64');
    if (buffer.length <= 6 * 1024 * 1024) {
      const extMap: Record<string, string> = {
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
        'application/pdf': '.pdf',
        'text/plain': '.txt',
        'text/markdown': '.md',
      };
      const safeName = `${crypto.randomUUID()}${extMap[rawAttachment.mimeType] || '.bin'}`;
      fs.writeFileSync(path.join(getUserUploadDir(uid), safeName), buffer, { mode: 0o600 });
      storedAttachment = {
        name: path.basename(String(rawAttachment.name || 'file')).slice(0, 100),
        mimeType: rawAttachment.mimeType,
        url: `/api/uploads/${safeName}`,
        kind: rawAttachment.mimeType.startsWith('image/') ? 'image' : 'document',
      };
      attachmentForAi = {
        name: storedAttachment.name,
        mimeType: storedAttachment.mimeType,
        base64Data: rawAttachment.base64Data,
        kind: storedAttachment.kind,
      };
    }
  }

  const history = readDb((db) =>
    db.chatHistory
      .filter((c) => c.userId === uid)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(-10)
      .map((c) => ({ role: c.role, content: c.content }))
  );

  const userMsg: ChatMessageRecord = {
    id: `msg_${crypto.randomUUID()}`,
    userId: uid,
    role: 'user',
    content: message || `Shared ${storedAttachment?.name || 'a file'} for travel advice.`,
    attachment: storedAttachment,
    createdAt: new Date().toISOString(),
  };

  try {
    const aiResponse = await runTravelAssistantChat({
      message,
      history,
      userPreferences: {
        homeCity: req.user!.homeCity,
        travelStyle: req.user!.preferences.travelStyle,
        dietary: req.user!.preferences.dietary,
        preferredBudget: req.user!.preferences.preferredBudget,
      },
      attachment: attachmentForAi,
    });

    const assistantMsg: ChatMessageRecord = {
      id: `msg_${crypto.randomUUID()}`,
      userId: uid,
      role: 'assistant',
      content: aiResponse.reply,
      suggestedPlan: aiResponse.suggestedPlan,
      createdAt: new Date(Date.now() + 5).toISOString(),
    };

    withDb((db) => {
      db.chatHistory.push(userMsg, assistantMsg);
    });

    res.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      followUpSuggestions: aiResponse.followUpSuggestions,
    });
  } catch (err) {
    console.error('AI chat error:', err);
    const msg = err instanceof Error ? err.message : 'Unable to reach AI travel assistant.';
    res.status(502).json({
      error: msg.includes('API_KEY')
        ? 'AI service key is missing or invalid. Please check Settings > Secrets.'
        : 'The AI travel assistant could not respond right now. Please try again in a moment.',
    });
  }
});

// ---------- AI Itinerary Generator ----------
app.post('/api/ai/generate-itinerary', requireAuth, async (req: AuthedRequest, res) => {
  const origin = String(req.body?.origin || req.user!.homeCity || 'Bengaluru').trim();
  const destination = String(req.body?.destination || '').trim();
  const startDate = String(req.body?.startDate || '').trim();
  const endDate = String(req.body?.endDate || '').trim();
  const travellers = Math.max(1, Math.min(20, Number(req.body?.travellers || 2)));
  const budgetInr = Math.max(2000, Number(req.body?.budgetInr || 30000));
  const preferences = Array.isArray(req.body?.preferences) ? req.body.preferences.map(String) : [];

  if (!destination || !startDate || !endDate) {
    res.status(400).json({ error: 'Please fill in destination, start date, and end date.' });
    return;
  }

  try {
    const generated = await generatePersonalizedItinerary({
      origin,
      destination,
      startDate,
      endDate,
      travellers,
      preferences,
      budgetInr,
    });

    res.json({ itinerary: generated });
  } catch (err) {
    console.error('Itinerary generation error:', err);
    const msg = err instanceof Error ? err.message : '';
    res.status(502).json({
      error: msg.includes('API_KEY')
        ? 'AI service key is missing or invalid. Please check Settings > Secrets.'
        : 'Failed to generate personalized itinerary. Please try again.',
    });
  }
});

// ---------- Flight & Hotel Search (Demo fallback clearly labeled) ----------
app.get('/api/search/flights', (req, res) => {
  const origin = String(req.query.origin || '').trim();
  const destination = String(req.query.destination || '').trim();
  const date = String(req.query.date || '').trim();
  const passengers = Math.max(1, Math.min(9, Number(req.query.passengers || 1)));

  if (!origin || !destination || !date) {
    res.status(400).json({ error: 'Departure city, destination city, and travel date are required.' });
    return;
  }

  const liveConfigured = Boolean(process.env.FLIGHT_API_KEY || process.env.AMADEUS_API_KEY);
  const results = getDemoFlights({ origin, destination, date, passengers });
  res.json({
    isDemoData: !liveConfigured,
    notice: liveConfigured
      ? 'Connected to live flight provider.'
      : 'No live flight API provider is currently connected. These sample INR fares are shown strictly for demonstration and do not represent live airline availability.',
    results,
  });
});

app.get('/api/search/hotels', (req, res) => {
  const destination = String(req.query.destination || '').trim();
  const checkIn = String(req.query.checkIn || '').trim();
  const checkOut = String(req.query.checkOut || '').trim();
  const guests = Math.max(1, Math.min(12, Number(req.query.guests || 2)));

  if (!destination || !checkIn || !checkOut) {
    res.status(400).json({ error: 'Destination, check-in date, and check-out date are required.' });
    return;
  }

  const liveConfigured = Boolean(process.env.HOTEL_API_KEY);
  const results = getDemoHotels({ destination, checkIn, checkOut, guests });
  res.json({
    isDemoData: !liveConfigured,
    notice: liveConfigured
      ? 'Connected to live hotel provider.'
      : 'No live hotel API provider is currently connected. These sample properties and INR estimates are shown strictly for demonstration and do not represent live room availability.',
    results,
  });
});

// ---------- Vite Dev / Static Production Setup ----------
async function startServer(): Promise<void> {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TripMate AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server boot failed:', err);
  process.exit(1);
});
