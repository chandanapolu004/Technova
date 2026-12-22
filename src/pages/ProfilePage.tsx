import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, Check, LogOut, Trash2, User as UserIcon } from 'lucide-react';
import { TRAVEL_STYLE_OPTIONS } from '../data/destinations.ts';
import { apiFetch, fileToBase64, formatINR, withAuthTokenUrl } from '../lib/api.ts';
import type { ItineraryRecord, PageId, SavedDestinationRecord, UserProfile } from '../types.ts';

interface ProfilePageProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
  onNavigate: (page: PageId, prefill?: { destination?: string; itineraryId?: string }) => void;
}

export function ProfilePage({ user, onUserUpdated, onLogout, onNavigate }: ProfilePageProps) {
  const [name, setName] = useState(user.name);
  const [homeCity, setHomeCity] = useState(user.homeCity);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl);
  const [travelStyle, setTravelStyle] = useState<string[]>(user.preferences.travelStyle || []);
  const [dietary, setDietary] = useState(user.preferences.dietary || 'No preference');
  const [preferredBudget, setPreferredBudget] = useState(
    user.preferences.preferredBudget || 'Moderate (₹25,000 – ₹60,000)'
  );
  const [savedDestinations, setSavedDestinations] = useState<SavedDestinationRecord[]>([]);
  const [itineraries, setItineraries] = useState<ItineraryRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setName(user.name);
    setHomeCity(user.homeCity);
    setAvatarUrl(user.avatarUrl);
    setTravelStyle(user.preferences.travelStyle || []);
    setDietary(user.preferences.dietary || 'No preference');
    setPreferredBudget(user.preferences.preferredBudget || 'Moderate (₹25,000 – ₹60,000)');
  }, [user]);

  useEffect(() => {
    Promise.all([
      apiFetch<{ savedDestinations: SavedDestinationRecord[] }>('/api/saved-destinations'),
      apiFetch<{ itineraries: ItineraryRecord[] }>('/api/itineraries'),
    ])
      .then(([s, i]) => {
        setSavedDestinations(s.savedDestinations);
        setItineraries(i.itineraries);
      })
      .catch(() => {
        // non-blocking
      });
  }, []);

  const toggleStyle = (style: string) => {
    setTravelStyle((prev) =>
      prev.includes(style) ? prev.filter((s) => s !== style) : [...prev, style]
    );
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please select a JPG, PNG, or WebP image.');
      return;
    }
    setError('');
    setUploading(true);
    try {
      const base64Data = await fileToBase64(file);
      const uploaded = await apiFetch<{ url: string }>('/api/uploads', {
        method: 'POST',
        body: JSON.stringify({ name: file.name, mimeType: file.type, base64Data }),
      });
      setAvatarUrl(uploaded.url);
      setFeedback('Photo uploaded. Click Save Profile to apply.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: name.trim(),
          homeCity: homeCity.trim(),
          avatarUrl,
          preferences: { travelStyle, dietary, preferredBudget, currency: 'INR' },
        }),
      });
      onUserUpdated(res.user);
      setFeedback('Profile and travel preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSaved = async (destId: string) => {
    await apiFetch(`/api/saved-destinations/${encodeURIComponent(destId)}`, { method: 'DELETE' });
    setSavedDestinations((prev) => prev.filter((d) => d.destinationId !== destId));
  };

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-10 space-y-10 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
            User Profile
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage your photo, home city, travel preferences, and saved items.
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="px-4 py-2 rounded-xl border border-slate-300 hover:border-red-300 hover:text-red-700 text-slate-700 text-sm font-medium flex items-center gap-2 self-start cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      <form onSubmit={handleSave} className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="relative w-20 h-20 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center overflow-hidden border border-sky-200 shrink-0">
            {avatarUrl ? (
              <img
                src={withAuthTokenUrl(avatarUrl)}
                alt={name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <UserIcon className="w-8 h-8" />
            )}
          </div>
          <div>
            <p className="font-display font-semibold text-lg text-slate-900">{user.name}</p>
            <p className="text-sm text-slate-500">{user.email}</p>
            <label className="mt-2 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-semibold cursor-pointer">
              <Camera className="w-3.5 h-3.5" />
              {uploading ? 'Uploading…' : 'Upload profile picture'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={handleAvatarUpload}
              />
            </label>
          </div>
        </div>

        {error && (
          <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
            {error}
          </div>
        )}
        {feedback && (
          <div className="px-4 py-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm flex items-center gap-2">
            <Check className="w-4 h-4" />
            {feedback}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Full name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Home city</label>
            <input
              type="text"
              value={homeCity}
              onChange={(e) => setHomeCity(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Dietary preference</label>
            <select
              value={dietary}
              onChange={(e) => setDietary(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            >
              <option>No preference</option>
              <option>Vegetarian-friendly</option>
              <option>Vegan</option>
              <option>Jain-friendly</option>
              <option>Halal-friendly</option>
              <option>Seafood lover</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Typical trip budget (INR)</label>
            <select
              value={preferredBudget}
              onChange={(e) => setPreferredBudget(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            >
              <option>Backpacker (Under ₹20,000)</option>
              <option>Moderate (₹25,000 – ₹60,000)</option>
              <option>Comfort (₹60,000 – ₹1,20,000)</option>
              <option>Luxury (₹1,20,000+)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Travel style preferences</label>
          <div className="flex flex-wrap gap-2">
            {TRAVEL_STYLE_OPTIONS.map((style) => {
              const active = travelStyle.includes(style);
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() => toggleStyle(style)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-sky-400'
                  }`}
                >
                  {style}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-sky-300 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {saving ? 'Saving…' : 'Save Profile'}
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <section className="space-y-3">
          <h2 className="font-display font-bold text-lg text-slate-900">
            Saved Destinations ({savedDestinations.length})
          </h2>
          {savedDestinations.length === 0 ? (
            <p className="text-sm text-slate-500">You have not saved any destinations yet.</p>
          ) : (
            <div className="space-y-2">
              {savedDestinations.map((d) => (
                <div
                  key={d.id}
                  className="p-4 rounded-2xl border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-sm text-slate-900">{d.name}</p>
                    <p className="text-xs text-slate-500">
                      {d.country} · {d.bestTime} · {formatINR(d.estimatedCostInr)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('planner', { destination: d.name })}
                      className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                    >
                      Plan
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(d.destinationId)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-display font-bold text-lg text-slate-900">
            Saved Itineraries ({itineraries.length})
          </h2>
          {itineraries.length === 0 ? (
            <p className="text-sm text-slate-500">No itineraries saved yet.</p>
          ) : (
            <div className="space-y-2">
              {itineraries.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => onNavigate('itinerary', { itineraryId: it.id })}
                  className="w-full text-left p-4 rounded-2xl border border-slate-200 hover:border-sky-300 transition-colors cursor-pointer"
                >
                  <p className="font-semibold text-sm text-slate-900">{it.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {it.destination} · {it.daysCount} days · {formatINR(it.budgetInr)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
