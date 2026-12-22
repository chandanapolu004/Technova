import { useEffect, useState, type FormEvent } from 'react';
import { Calendar, Compass, Loader2, Sparkles, Users } from 'lucide-react';
import { DESTINATIONS, TRAVEL_STYLE_OPTIONS } from '../data/destinations.ts';
import { apiFetch, formatINR } from '../lib/api.ts';
import type { BudgetBreakdown, ItineraryDay, ItineraryRecord, PageId, TripRecord } from '../types.ts';

interface TripPlannerPageProps {
  initialDestination?: string;
  homeCity?: string;
  isAuthenticated: boolean;
  onNavigate: (page: PageId, prefill?: { itineraryId?: string }) => void;
  onTripSaved?: () => void;
}

interface GeneratedPayload {
  title: string;
  summary: string;
  days: ItineraryDay[];
  budgetBreakdown: BudgetBreakdown;
  travelTips: string[];
}

function defaultDateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export function TripPlannerPage({
  initialDestination = '',
  homeCity = 'Bengaluru',
  isAuthenticated,
  onNavigate,
  onTripSaved,
}: TripPlannerPageProps) {
  const [origin, setOrigin] = useState(homeCity || 'Bengaluru');
  const [destination, setDestination] = useState(initialDestination || 'Alleppey & Munnar, Kerala');
  const [startDate, setStartDate] = useState(defaultDateOffset(21));
  const [endDate, setEndDate] = useState(defaultDateOffset(25));
  const [travellers, setTravellers] = useState(2);
  const [budgetInr, setBudgetInr] = useState(40000);
  const [preferences, setPreferences] = useState<string[]>(['Nature', 'Local Food', 'Relaxation']);
  const [notes, setNotes] = useState('');
  const [generating, setGenerating] = useState(false);
  const [savingTripOnly, setSavingTripOnly] = useState(false);
  const [error, setError] = useState('');
  const [generatedMessage, setGeneratedMessage] = useState('');

  useEffect(() => {
    if (initialDestination) {
      setDestination(initialDestination);
    }
  }, [initialDestination]);

  useEffect(() => {
    if (homeCity) setOrigin(homeCity);
  }, [homeCity]);

  const togglePref = (pref: string) => {
    setPreferences((prev) =>
      prev.includes(pref) ? prev.filter((p) => p !== pref) : [...prev, pref]
    );
  };

  const validateDates = (): boolean => {
    if (!origin.trim() || !destination.trim()) {
      setError('Please enter both a starting city and destination.');
      return false;
    }
    if (!startDate || !endDate || new Date(endDate) < new Date(startDate)) {
      setError('End date must be on or after the start date.');
      return false;
    }
    return true;
  };

  const handleSaveTripOnly = async () => {
    setError('');
    setGeneratedMessage('');
    if (!isAuthenticated) {
      onNavigate('auth');
      return;
    }
    if (!validateDates()) return;

    setSavingTripOnly(true);
    try {
      await apiFetch<{ trip: TripRecord }>('/api/trips', {
        method: 'POST',
        body: JSON.stringify({
          title: `${destination.split(',')[0].trim()} Escape`,
          origin: origin.trim(),
          destination: destination.trim(),
          startDate,
          endDate,
          travellers,
          preferences,
          budgetInr,
          notes,
          status: 'Planning',
        }),
      });
      onTripSaved?.();
      setGeneratedMessage('Trip saved to My Trips.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save trip.');
    } finally {
      setSavingTripOnly(false);
    }
  };

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setGeneratedMessage('');
    if (!isAuthenticated) {
      onNavigate('auth');
      return;
    }
    if (!validateDates()) return;

    setGenerating(true);
    try {
      const gen = await apiFetch<{ itinerary: GeneratedPayload }>('/api/ai/generate-itinerary', {
        method: 'POST',
        body: JSON.stringify({
          origin: origin.trim(),
          destination: destination.trim(),
          startDate,
          endDate,
          travellers,
          preferences,
          budgetInr,
        }),
      });

      const savedTrip = await apiFetch<{ trip: TripRecord }>('/api/trips', {
        method: 'POST',
        body: JSON.stringify({
          title: gen.itinerary.title,
          origin: origin.trim(),
          destination: destination.trim(),
          startDate,
          endDate,
          travellers,
          preferences,
          budgetInr,
          budgetBreakdown: gen.itinerary.budgetBreakdown,
          notes: notes || gen.itinerary.summary,
          status: 'Planning',
        }),
      });

      const savedItin = await apiFetch<{ itinerary: ItineraryRecord }>('/api/itineraries', {
        method: 'POST',
        body: JSON.stringify({
          tripId: savedTrip.trip.id,
          title: gen.itinerary.title,
          destination: destination.trim(),
          travellers,
          budgetInr,
          summary: gen.itinerary.summary,
          days: gen.itinerary.days,
          budgetBreakdown: gen.itinerary.budgetBreakdown,
          travelTips: gen.itinerary.travelTips,
        }),
      });

      onTripSaved?.();
      onNavigate('itinerary', { itineraryId: savedItin.itinerary.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate trip plan.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-10 space-y-8 animate-fade-up">
      <div className="pb-6 border-b border-slate-200">
        <p className="text-sm font-medium text-teal-700">Trip Planner</p>
        <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
          Build a personalized trip plan
        </h1>
        <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
          Enter your dates, travellers, and INR budget. TripMate AI generates a day-by-day schedule with local food suggestions and saves both the trip and itinerary to your account.
        </p>
      </div>

      {!isAuthenticated && (
        <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-sky-900">
            Sign in to save your trips and generate personalized AI itineraries.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            Sign In
          </button>
        </div>
      )}

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          {error}
        </div>
      )}
      {generatedMessage && (
        <div className="px-4 py-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm flex items-center justify-between gap-4">
          <span>{generatedMessage}</span>
          <button
            type="button"
            onClick={() => onNavigate('trips')}
            className="font-semibold underline cursor-pointer"
          >
            View My Trips
          </button>
        </div>
      )}

      <form onSubmit={handleGenerate} className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Starting location</label>
            <input
              type="text"
              required
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="Bengaluru"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Destination</label>
            <input
              type="text"
              required
              list="tripmate-destinations"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Jaipur, Rajasthan"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            />
            <datalist id="tripmate-destinations">
              {DESTINATIONS.map((d) => (
                <option key={d.id} value={`${d.name}, ${d.country}`} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-sky-600" />
              Start date
            </label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-sky-600" />
              End date
            </label>
            <input
              type="date"
              required
              value={endDate}
              min={startDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-sky-600" />
              Travellers
            </label>
            <input
              type="number"
              min={1}
              max={20}
              required
              value={travellers}
              onChange={(e) => setTravellers(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-sky-50/70 border border-sky-100 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <label className="text-sm font-medium text-slate-800">Total target budget (INR)</label>
            <span className="font-mono text-lg font-bold text-sky-700 tabular-nums">
              {formatINR(budgetInr)}
            </span>
          </div>
          <input
            type="range"
            min={8000}
            max={300000}
            step={2000}
            value={Math.min(300000, budgetInr)}
            onChange={(e) => setBudgetInr(Number(e.target.value))}
            className="w-full accent-sky-600"
          />
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Approx. {formatINR(budgetInr / Math.max(1, travellers))} per traveller</span>
            <input
              type="number"
              min={2000}
              step={1000}
              value={budgetInr}
              onChange={(e) => setBudgetInr(Math.max(2000, Number(e.target.value) || 2000))}
              className="w-32 px-2.5 py-1 rounded-lg border border-sky-200 bg-white font-mono text-xs text-right tabular-nums text-slate-900"
              aria-label="Exact INR budget"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Travel preferences</label>
          <div className="flex flex-wrap gap-2">
            {TRAVEL_STYLE_OPTIONS.map((pref) => {
              const active = preferences.includes(pref);
              return (
                <button
                  key={pref}
                  type="button"
                  onClick={() => togglePref(pref)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-sky-400'
                  }`}
                >
                  {pref}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Optional notes</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Celebration trip, travelling with parents, prefer morning flights…"
            className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={generating || savingTripOnly}
            className="px-6 py-3 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 text-white font-semibold text-sm transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating AI Trip Plan…
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Personalized Plan
              </>
            )}
          </button>

          <button
            type="button"
            disabled={generating || savingTripOnly}
            onClick={handleSaveTripOnly}
            className="px-5 py-3 rounded-xl border border-slate-300 hover:border-sky-400 text-slate-800 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            {savingTripOnly ? 'Saving…' : 'Save Draft Trip Only'}
          </button>
        </div>
      </form>
    </div>
  );
}
