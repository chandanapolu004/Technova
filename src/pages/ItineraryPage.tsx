import { useEffect, useState, type FormEvent } from 'react';
import { Calendar, Compass, Loader2, MapPin, Plus, Trash2, Utensils } from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api.ts';
import type { ItineraryRecord, PageId } from '../types.ts';

interface ItineraryPageProps {
  selectedId?: string;
  isAuthenticated: boolean;
  onNavigate: (page: PageId, prefill?: { destination?: string }) => void;
}

export function ItineraryPage({ selectedId, isAuthenticated, onNavigate }: ItineraryPageProps) {
  const [itineraries, setItineraries] = useState<ItineraryRecord[]>([]);
  const [active, setActive] = useState<ItineraryRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  // Quick generator inputs
  const [destination, setDestination] = useState('');
  const [daysCount, setDaysCount] = useState(3);
  const [travellers, setTravellers] = useState(2);
  const [budgetInr, setBudgetInr] = useState(30000);

  const loadItineraries = async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ itineraries: ItineraryRecord[] }>('/api/itineraries');
      setItineraries(res.itineraries);
      if (selectedId) {
        const found = res.itineraries.find((i) => i.id === selectedId);
        setActive(found || res.itineraries[0] || null);
      } else if (!active && res.itineraries.length > 0) {
        setActive(res.itineraries[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load itineraries.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItineraries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, selectedId]);

  const handleQuickGenerate = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onNavigate('auth');
      return;
    }
    if (!destination.trim()) {
      setError('Enter a destination to generate an itinerary.');
      return;
    }
    setError('');
    setGenerating(true);
    try {
      const start = new Date();
      start.setDate(start.getDate() + 14);
      const end = new Date(start);
      end.setDate(end.getDate() + Math.max(0, daysCount - 1));

      const gen = await apiFetch<{
        itinerary: {
          title: string;
          summary: string;
          days: ItineraryRecord['days'];
          budgetBreakdown: ItineraryRecord['budgetBreakdown'];
          travelTips: string[];
        };
      }>('/api/ai/generate-itinerary', {
        method: 'POST',
        body: JSON.stringify({
          origin: 'Bengaluru',
          destination: destination.trim(),
          startDate: start.toISOString().split('T')[0],
          endDate: end.toISOString().split('T')[0],
          travellers,
          preferences: ['Sightseeing', 'Local Food', 'Balanced Pace'],
          budgetInr,
        }),
      });

      const saved = await apiFetch<{ itinerary: ItineraryRecord }>('/api/itineraries', {
        method: 'POST',
        body: JSON.stringify({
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

      setItineraries((prev) => [saved.itinerary, ...prev]);
      setActive(saved.itinerary);
      setDestination('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate itinerary.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/itineraries/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const next = itineraries.filter((i) => i.id !== id);
      setItineraries(next);
      if (active?.id === id) setActive(next[0] || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete itinerary.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 space-y-8 animate-fade-up">
      <div className="pb-6 border-b border-slate-200 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-teal-700">AI Itinerary Generator</p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
            Day-by-day travel schedules
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('planner')}
          className="text-sm font-semibold text-sky-700 hover:underline self-start md:self-auto cursor-pointer"
        >
          Use Full Trip Planner →
        </button>
      </div>

      {/* Quick AI Generator Form */}
      <form
        onSubmit={handleQuickGenerate}
        className="p-5 rounded-2xl bg-sky-50/70 border border-sky-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
      >
        <div className="lg:col-span-4">
          <label className="block text-xs font-medium text-slate-700 mb-1">Destination</label>
          <input
            type="text"
            required
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="e.g., Udaipur, Rajasthan"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">Days</label>
          <input
            type="number"
            min={1}
            max={10}
            value={daysCount}
            onChange={(e) => setDaysCount(Math.max(1, Math.min(10, Number(e.target.value) || 3)))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono tabular-nums"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">Travellers</label>
          <input
            type="number"
            min={1}
            max={16}
            value={travellers}
            onChange={(e) => setTravellers(Math.max(1, Number(e.target.value) || 1))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono tabular-nums"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">Budget (INR)</label>
          <input
            type="number"
            min={3000}
            step={1000}
            value={budgetInr}
            onChange={(e) => setBudgetInr(Math.max(3000, Number(e.target.value) || 20000))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono tabular-nums"
          />
        </div>
        <div className="lg:col-span-2">
          <button
            type="submit"
            disabled={generating}
            className="w-full px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 text-white text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {generating ? 'Creating…' : 'Generate'}
          </button>
        </div>
      </form>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          {error}
        </div>
      )}

      {!isAuthenticated ? (
        <div className="p-12 rounded-2xl border border-dashed border-slate-300 text-center bg-slate-50">
          <Compass className="w-6 h-6 text-sky-600 mx-auto" />
          <p className="mt-3 font-display font-semibold text-slate-900">Sign in to generate and save itineraries</p>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="mt-4 px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold cursor-pointer"
          >
            Sign In
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sidebar list */}
          <aside className="lg:col-span-4 space-y-2.5">
            <h2 className="font-display font-semibold text-sm text-slate-500 mb-3">
              Saved Itineraries ({itineraries.length})
            </h2>
            {loading && <div className="h-24 rounded-xl bg-slate-100 animate-pulse" />}
            {!loading && itineraries.length === 0 && (
              <p className="text-sm text-slate-500">Use the form above to generate your first schedule.</p>
            )}
            {itineraries.map((it) => {
              const selected = active?.id === it.id;
              return (
                <div
                  key={it.id}
                  className={`p-4 rounded-2xl border transition-colors ${
                    selected
                      ? 'bg-sky-50 border-sky-300'
                      : 'bg-white border-slate-200 hover:border-sky-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActive(it)}
                    className="w-full text-left cursor-pointer"
                  >
                    <p className="font-display font-semibold text-sm text-slate-900">{it.title}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      {it.destination} · {it.daysCount} days · {formatINR(it.budgetInr)}
                    </p>
                  </button>
                  <div className="mt-2 pt-2 border-t border-slate-200/70 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => onNavigate('map', { destination: it.destination })}
                      className="text-xs font-medium text-sky-700 hover:underline cursor-pointer"
                    >
                      Open map
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(it.id)}
                      aria-label={`Delete ${it.title}`}
                      className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </aside>

          {/* Active itinerary view */}
          <section className="lg:col-span-8">
            {!active ? (
              <div className="p-12 rounded-2xl border border-dashed border-slate-300 text-center bg-slate-50">
                <p className="text-slate-600 text-sm">Select or generate an itinerary to view the schedule.</p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="p-6 rounded-3xl bg-white border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 text-teal-700 font-medium">
                      <Calendar className="w-3.5 h-3.5" /> {active.daysCount} Days
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{active.travellers} travellers</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      Est. {formatINR(active.budgetInr)}
                    </span>
                  </div>
                  <h2 className="font-display font-bold text-2xl text-slate-900">{active.title}</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">{active.summary}</p>
                  {active.budgetBreakdown && (
                    <div className="pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                      {[
                        { label: 'Transport', value: active.budgetBreakdown.transportation },
                        { label: 'Stay', value: active.budgetBreakdown.hotel },
                        { label: 'Food', value: active.budgetBreakdown.food },
                        { label: 'Activities', value: active.budgetBreakdown.activities },
                        { label: 'Other', value: active.budgetBreakdown.other },
                      ].map((b) => (
                        <div key={b.label}>
                          <p className="text-slate-500">{b.label}</p>
                          <p className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                            {formatINR(b.value)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Day by day cards */}
                <div className="space-y-4">
                  {active.days.map((day) => (
                    <article
                      key={day.day}
                      className="rounded-3xl bg-white border border-slate-200 overflow-hidden"
                    >
                      <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-semibold text-sky-700">
                            Day {day.day}
                          </span>
                          <h3 className="font-display font-semibold text-lg text-slate-900">
                            {day.theme}
                          </h3>
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                          Daily est. {formatINR(day.estimatedDailyCostInr)}
                        </span>
                      </div>

                      <div className="p-6 divide-y divide-slate-100">
                        {[
                          { label: 'Morning', slot: day.morning },
                          { label: 'Afternoon', slot: day.afternoon },
                          { label: 'Evening', slot: day.evening },
                        ].map(({ label, slot }) => (
                          <div key={label} className="py-4 first:pt-0 last:pb-0 grid grid-cols-1 sm:grid-cols-12 gap-3">
                            <div className="sm:col-span-2 text-xs font-semibold text-teal-700">
                              {label}
                            </div>
                            <div className="sm:col-span-8 space-y-1">
                              <p className="font-semibold text-sm text-slate-900">{slot.title}</p>
                              <p className="text-sm text-slate-600 leading-relaxed">{slot.description}</p>
                              <p className="text-xs text-slate-500 inline-flex items-center gap-1 pt-0.5">
                                <MapPin className="w-3 h-3 text-sky-600" />
                                {slot.location}
                              </p>
                              {slot.foodTip && (
                                <p className="text-xs text-teal-800 pt-0.5">Food tip: {slot.foodTip}</p>
                              )}
                            </div>
                            <div className="sm:col-span-2 sm:text-right font-mono text-xs font-semibold text-slate-700 tabular-nums">
                              {slot.costInr > 0 ? formatINR(slot.costInr) : 'Included / Free'}
                            </div>
                          </div>
                        ))}
                      </div>

                      {day.foodRecommendations?.length > 0 && (
                        <div className="px-6 py-3.5 bg-teal-50/50 border-t border-teal-100 flex flex-wrap items-center gap-2 text-xs text-teal-900">
                          <Utensils className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                          <span className="font-semibold">Must-try food:</span>
                          <span>{day.foodRecommendations.join(' · ')}</span>
                        </div>
                      )}
                    </article>
                  ))}
                </div>

                {active.travelTips?.length > 0 && (
                  <div className="p-6 rounded-2xl bg-sky-50/60 border border-sky-100 space-y-2">
                    <h3 className="font-display font-semibold text-sm text-slate-900">Practical Travel Tips</h3>
                    <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                      {active.travelTips.map((tip, i) => (
                        <li key={i}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
