import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  avatarUrl: string;
  homeCity: string;
  preferences: {
    travelStyle: string[];
    dietary: string;
    preferredBudget: string;
    currency: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  homeCity: string;
  preferences: StoredUser['preferences'];
  createdAt: string;
  updatedAt: string;
}

export interface StoredSession {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface ResetToken {
  token: string;
  userId: string;
  email: string;
  expiresAt: string;
}

export interface BudgetBreakdown {
  transportation: number;
  hotel: number;
  food: number;
  activities: number;
  other: number;
}

export interface TripRecord {
  id: string;
  userId: string;
  title: string;
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  travellers: number;
  preferences: string[];
  budgetInr: number;
  budgetBreakdown: BudgetBreakdown;
  notes: string;
  status: 'Planning' | 'Confirmed' | 'Completed';
  createdAt: string;
  updatedAt: string;
}

export interface ItinerarySlot {
  title: string;
  description: string;
  location: string;
  costInr: number;
  foodTip?: string;
}

export interface ItineraryDay {
  day: number;
  date?: string;
  theme: string;
  morning: ItinerarySlot;
  afternoon: ItinerarySlot;
  evening: ItinerarySlot;
  foodRecommendations: string[];
  estimatedDailyCostInr: number;
}

export interface ItineraryRecord {
  id: string;
  userId: string;
  tripId?: string;
  title: string;
  destination: string;
  daysCount: number;
  travellers: number;
  budgetInr: number;
  summary: string;
  days: ItineraryDay[];
  budgetBreakdown: BudgetBreakdown;
  travelTips: string[];
  createdAt: string;
}

export interface SavedDestinationRecord {
  id: string;
  userId: string;
  destinationId: string;
  name: string;
  country: string;
  category: string;
  estimatedCostInr: number;
  bestTime: string;
  imageKey: string;
  notes: string;
  savedAt: string;
}

export interface ChatAttachment {
  name: string;
  mimeType: string;
  url: string;
  kind: 'image' | 'document';
}

export interface ChatMessageRecord {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  attachment?: ChatAttachment;
  suggestedPlan?: {
    title: string;
    destination: string;
    origin?: string;
    daysCount: number;
    travellers: number;
    estimatedBudgetInr: number;
    summary: string;
    highlights: string[];
  };
  createdAt: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  sessions: StoredSession[];
  resetTokens: ResetToken[];
  trips: TripRecord[];
  itineraries: ItineraryRecord[];
  savedDestinations: SavedDestinationRecord[];
  chatHistory: ChatMessageRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'tripmate_db.json');

const EMPTY_DB: DatabaseSchema = {
  users: [],
  sessions: [],
  resetTokens: [],
  trips: [],
  itineraries: [],
  savedDestinations: [],
  chatHistory: [],
};

function ensureDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true, mode: 0o700 });
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function toPublicUser(user: StoredUser): PublicUser {
  const { passwordHash: _ignored, ...rest } = user;
  return rest;
}

function loadDb(): DatabaseSchema {
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    saveDb(EMPTY_DB);
    return structuredClone(EMPTY_DB);
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      resetTokens: Array.isArray(parsed.resetTokens) ? parsed.resetTokens : [],
      trips: Array.isArray(parsed.trips) ? parsed.trips : [],
      itineraries: Array.isArray(parsed.itineraries) ? parsed.itineraries : [],
      savedDestinations: Array.isArray(parsed.savedDestinations) ? parsed.savedDestinations : [],
      chatHistory: Array.isArray(parsed.chatHistory) ? parsed.chatHistory : [],
    };
  } catch {
    return structuredClone(EMPTY_DB);
  }
}

function saveDb(db: DatabaseSchema): void {
  ensureDirs();
  const tmpPath = `${DB_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpPath, DB_FILE);
}

export function withDb<T>(fn: (db: DatabaseSchema) => T): T {
  const db = loadDb();
  const result = fn(db);
  saveDb(db);
  return result;
}

export function readDb<T>(fn: (db: DatabaseSchema) => T): T {
  const db = loadDb();
  return fn(db);
}

export function getUserUploadDir(userId: string): string {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  const dir = path.join(UPLOADS_DIR, safeId);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  return dir;
}

export function createSession(db: DatabaseSchema, userId: string): StoredSession {
  const now = new Date();
  const expires = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 14);
  const session: StoredSession = {
    token: crypto.randomBytes(32).toString('hex'),
    userId,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };
  db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now.getTime());
  db.sessions.push(session);
  return session;
}

export function ensureSeedDemoUser(): PublicUser {
  return withDb((db) => {
    const email = 'demo@tripmate.ai';
    let user = db.users.find((u) => u.email === email);
    if (!user) {
      const now = new Date().toISOString();
      user = {
        id: 'user_demo_traveler',
        name: 'Aarav Mehta',
        email,
        passwordHash: hashPassword('TripMateDemo2026!'),
        avatarUrl: '',
        homeCity: 'Bengaluru',
        preferences: {
          travelStyle: ['Coastal', 'Culture', 'Food'],
          dietary: 'Vegetarian-friendly',
          preferredBudget: 'Moderate (₹25,000 – ₹60,000)',
          currency: 'INR',
        },
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(user);

      const tripId1 = 'trip_demo_kerala';
      db.trips.push({
        id: tripId1,
        userId: user.id,
        title: 'Kerala Backwaters & Tea Hills',
        origin: 'Bengaluru',
        destination: 'Alleppey & Munnar, Kerala',
        startDate: '2027-01-16',
        endDate: '2027-01-20',
        travellers: 2,
        preferences: ['Nature', 'Relaxation', 'Local Food'],
        budgetInr: 42000,
        budgetBreakdown: {
          transportation: 9500,
          hotel: 16500,
          food: 7000,
          activities: 6000,
          other: 3000,
        },
        notes: 'Overnight houseboat on day 2, sunrise tea estate walk in Munnar.',
        status: 'Confirmed',
        createdAt: now,
        updatedAt: now,
      });

      db.trips.push({
        id: 'trip_demo_jaipur',
        userId: user.id,
        title: 'Pink City Heritage Weekend',
        origin: 'Mumbai',
        destination: 'Jaipur, Rajasthan',
        startDate: '2027-02-12',
        endDate: '2027-02-15',
        travellers: 3,
        preferences: ['Heritage', 'Architecture', 'Shopping'],
        budgetInr: 54000,
        budgetBreakdown: {
          transportation: 18000,
          hotel: 18000,
          food: 8000,
          activities: 6500,
          other: 3500,
        },
        notes: 'Visit Amber Fort early morning to beat the crowd.',
        status: 'Planning',
        createdAt: now,
        updatedAt: now,
      });

      db.savedDestinations.push(
        {
          id: 'save_demo_1',
          userId: user.id,
          destinationId: 'ladakh',
          name: 'Leh & Pangong Lake',
          country: 'India',
          category: 'Mountains',
          estimatedCostInr: 38000,
          bestTime: 'May – September',
          imageKey: 'ladakh',
          notes: 'Bucket list high-altitude road trip.',
          savedAt: now,
        },
        {
          id: 'save_demo_2',
          userId: user.id,
          destinationId: 'bali',
          name: 'Bali Coast & Ubud',
          country: 'Indonesia',
          category: 'Islands',
          estimatedCostInr: 68000,
          bestTime: 'April – October',
          imageKey: 'bali',
          notes: 'Great for a 6-day cliff and temple escape.',
          savedAt: now,
        }
      );

      db.itineraries.push({
        id: 'itin_demo_kerala',
        userId: user.id,
        tripId: tripId1,
        title: '4-Day Kerala Coastal & Backwaters Plan',
        destination: 'Alleppey & Kochi, Kerala',
        daysCount: 4,
        travellers: 2,
        budgetInr: 42000,
        summary:
          'Balanced coastal escape pairing Fort Kochi heritage streets with an Alleppey backwater houseboat and quiet beach sunsets.',
        budgetBreakdown: {
          transportation: 9500,
          hotel: 16500,
          food: 7000,
          activities: 6000,
          other: 3000,
        },
        travelTips: [
          'Pre-book an AC houseboat berth during December–February peak season.',
          'Carry light cotton clothing and reef-safe sunscreen for the backwaters.',
          'Try karimeen pollichathu and appam with stew at family-run waterfront kitchens.',
        ],
        days: [
          {
            day: 1,
            theme: 'Fort Kochi Heritage & Harbour Light',
            morning: {
              title: 'Arrive in Kochi & Fort Kochi Walking Loop',
              description: 'Stroll past Chinese fishing nets, Santa Cruz Basilica, and shaded Portuguese bungalows.',
              location: 'Fort Kochi',
              costInr: 1200,
            },
            afternoon: {
              title: 'Jew Town & Spice Warehouse Exploration',
              description: 'Browse antique lanes, Paradesi Synagogue exterior, and cardamom spice traders.',
              location: 'Mattancherry',
              costInr: 1400,
              foodTip: 'Lunch at a café on Princess Street serving Kerala prawn or vegetable curry.',
            },
            evening: {
              title: 'Marine Drive Sunset & Kathakali Performance',
              description: 'Catch golden hour along the harbour followed by a traditional dance show.',
              location: 'Kochi Cultural Centre',
              costInr: 1600,
            },
            foodRecommendations: ['Appam & Vegetable Stew', 'Malabar Parotta', 'Filter Coffee at Kashi Art Café'],
            estimatedDailyCostInr: 4200,
          },
          {
            day: 2,
            theme: 'Alleppey Backwaters & Houseboat Stay',
            morning: {
              title: 'Scenic Drive to Alleppey Pier',
              description: 'Transfer south past paddy fields and board your traditional kettuvallam houseboat.',
              location: 'Punnamada Jetty, Alleppey',
              costInr: 2200,
            },
            afternoon: {
              title: 'Drift Through Vembanad Canals',
              description: 'Watch village life unfold along narrow palm-lined waterways with fresh onboard lunch.',
              location: 'Vembanad Lake',
              costInr: 4800,
              foodTip: 'Traditional Kerala Sadhya served on a banana leaf aboard the boat.',
            },
            evening: {
              title: 'Anchored Twilight Dinner on Deck',
              description: 'Quiet evening watching lanterns reflect across calm backwater ripples.',
              location: 'Kuttanad Backwaters',
              costInr: 1500,
            },
            foodRecommendations: ['Banana Leaf Sadhya', 'Karimeen Pollichathu', 'Fresh Tender Coconut Water'],
            estimatedDailyCostInr: 8500,
          },
          {
            day: 3,
            theme: 'Marari Beach & Slow Coastal Living',
            morning: {
              title: 'Morning Canoe Paddle & Breakfast',
              description: 'Take a silent narrow-canal shikhara ride to spot kingfishers before checkout.',
              location: 'Alleppey Canals',
              costInr: 1300,
            },
            afternoon: {
              title: 'Relaxed Afternoon at Marari Beach',
              description: 'Unwind beneath coconut palms on one of Kerala’s quietest stretches of shoreline.',
              location: 'Mararikulam',
              costInr: 2200,
              foodTip: 'Coastal grill lunch with fresh lime soda near Marari village.',
            },
            evening: {
              title: 'Ayurvedic Herbal Spa & Sunset Walk',
              description: 'Book a restorative Abhyanga massage and enjoy a breezy shoreline dinner.',
              location: 'Marari Coast',
              costInr: 2500,
            },
            foodRecommendations: ['Kerala Fish Molee', 'Puttu & Kadala Curry', 'Jackfruit Chips'],
            estimatedDailyCostInr: 6000,
          },
          {
            day: 4,
            theme: 'Alappuzha Lighthouse & Departure',
            morning: {
              title: 'Alappuzha Lighthouse & Local Market',
              description: 'Pick up coir crafts, banana chips, and spices before your return journey.',
              location: 'Alappuzha Town',
              costInr: 900,
            },
            afternoon: {
              title: 'Transfer to Kochi Airport / Station',
              description: 'Relaxed lunch en route to Ernakulam before boarding your flight or train home.',
              location: 'Ernakulam',
              costInr: 2400,
            },
            evening: {
              title: 'Homeward Journey',
              description: 'Arrive back with memories and saved photo notes in TripMate AI.',
              location: 'Bengaluru',
              costInr: 0,
            },
            foodRecommendations: ['Pazham Pori (Banana Fritters)', 'Nadan Veg Biryani'],
            estimatedDailyCostInr: 3300,
          },
        ],
        createdAt: now,
      });
    }
    return toPublicUser(user);
  });
}
