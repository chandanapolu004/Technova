import { useEffect, useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, Calendar, MapPin, Search, X } from 'lucide-react';
import { DESTINATIONS } from '../data/destinations.ts';
import { apiFetch, formatINR } from '../lib/api.ts';
import { DestinationArtwork } from '../components/DestinationArtwork.tsx';
import type { DestinationItem, PageId, SavedDestinationRecord } from '../types.ts';

interface ExplorePageProps {
  initialQuery?: string;
  selectedDestination?: DestinationItem | null;
  onClearSelected?: () => void;
  isAuthenticated: boolean;
  onNavigate: (page: PageId, prefill?: { destination?: string }) => void;
}

const CATEGORIES: Array<'All' | DestinationItem['category']> = [
  'All',
  'Beaches',
  'Mountains',
  'Heritage',
  'Islands',
  'Nature',
  'Cities',
];

export function ExplorePage({
  initialQuery = '',
  selectedDestination = null,
  onClearSelected,
  isAuthenticated,
  onNavigate,
}: ExplorePageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<'All' | DestinationItem['category']>('All');
  const [maxBudget, setMaxBudget] = useState<number>(150000);
  const [regionFilter, setRegionFilter] = useState<'All' | 'India' | 'International'>('All');
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [activeDest, setActiveDest] = useState<DestinationItem | null>(selectedDestination);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    if (selectedDestination) {
      setActiveDest(selectedDestination);
    }
  }, [selectedDestination]);

  useEffect(() => {
    if (!isAuthenticated) {
      setSavedIds([]);
      return;
    }
    apiFetch<{ savedDestinations: SavedDestinationRecord[] }>('/api/saved-destinations')
      .then((res) => setSavedIds(res.savedDestinations.map((s) => s.destinationId)))
      .catch(() => {
        // non-blocking
      });
  }, [isAuthenticated]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DESTINATIONS.filter((d) => {
      if (category !== 'All' && d.category !== category) return false;
      if (regionFilter === 'India' && d.country !== 'India') return false;
      if (regionFilter === 'International' && d.country === 'India') return false;
      if (d.estimatedCostInr > maxBudget) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.region.toLowerCase().includes(q) ||
        d.country.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.attractions.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [query, category, regionFilter, maxBudget]);

  const toggleSave = async (dest: DestinationItem) => {
    if (!isAuthenticated) {
      onNavigate('auth');
      return;
    }
    const isSaved = savedIds.includes(dest.id);
    try {
      if (isSaved) {
        await apiFetch(`/api/saved-destinations/${encodeURIComponent(dest.id)}`, { method: 'DELETE' });
        setSavedIds((prev) => prev.filter((id) => id !== dest.id));
        setNotice(`Removed ${dest.name} from saved destinations.`);
      } else {
        await apiFetch('/api/saved-destinations', {
          method: 'POST',
          body: JSON.stringify({
            destinationId: dest.id,
            name: dest.name,
            country: dest.country,
            category: dest.category,
            estimatedCostInr: dest.estimatedCostInr,
            bestTime: dest.bestTime,
            imageKey: dest.imageKey,
          }),
        });
        setSavedIds((prev) => [...prev, dest.id]);
        setNotice(`Saved ${dest.name} to your profile.`);
      }
      window.setTimeout(() => setNotice(''), 2600);
    } catch {
      setNotice('Could not update saved destination.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 space-y-8 animate-fade-up">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-sm font-medium text-teal-700">Destination Explorer</p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
            Find your next destination
          </h1>
        </div>
        <p className="text-sm text-slate-500 tabular-nums">
          Showing {filtered.length} of {DESTINATIONS.length} destinations
        </p>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm">
          {notice}
        </div>
      )}

      {/* Search & Filters */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search city, country, or attraction…"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value as 'All' | 'India' | 'International')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
            >
              <option value="All">All regions</option>
              <option value="India">India only</option>
              <option value="International">International</option>
            </select>
          </div>
          <div className="md:col-span-3 flex flex-col justify-center px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Max est. cost</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatINR(maxBudget)}
              </span>
            </div>
            <input
              type="range"
              min={15000}
              max={150000}
              step={5000}
              value={maxBudget}
              onChange={(e) => setMaxBudget(Number(e.target.value))}
              className="w-full accent-sky-600 mt-1"
            />
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit max-w-full overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                category === cat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="p-12 rounded-2xl border border-dashed border-slate-300 text-center bg-slate-50">
          <p className="font-display font-semibold text-slate-800">No destinations match your filters</p>
          <p className="text-sm text-slate-500 mt-1">Try broadening the search or raising the maximum budget.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('All');
              setRegionFilter('All');
              setMaxBudget(150000);
            }}
            className="mt-4 px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((dest) => {
            const isSaved = savedIds.includes(dest.id);
            return (
              <div
                key={dest.id}
                className="group bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col hover:border-sky-300 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setActiveDest(dest)}
                  className="text-left cursor-pointer"
                >
                  <DestinationArtwork
                    imageKey={dest.imageKey}
                    imageUrl={dest.imageUrl}
                    title={dest.name}
                    subtitle={`${dest.region}, ${dest.country}`}
                    coordinates={dest.coordinatesLabel}
                    className="aspect-[4/3] w-full"
                  />
                </button>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {dest.category} · {dest.country}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleSave(dest)}
                      className={`inline-flex items-center gap-1 font-medium cursor-pointer ${
                        isSaved ? 'text-teal-700' : 'text-slate-500 hover:text-sky-700'
                      }`}
                    >
                      {isSaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                      {isSaved ? 'Saved' : 'Save'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveDest(dest)}
                    className="text-left mt-1.5 font-display font-semibold text-lg text-slate-900 hover:text-sky-700 transition-colors cursor-pointer"
                  >
                    {dest.name}
                  </button>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed line-clamp-2 flex-1">
                    {dest.description}
                  </p>
                  <p className="mt-3 text-xs text-slate-500">
                    Best time: <span className="text-slate-700 font-medium">{dest.bestTime}</span> ·{' '}
                    {dest.recommendedDays} days
                  </p>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="font-mono font-semibold text-sm text-slate-900 tabular-nums">
                      Est. {formatINR(dest.estimatedCostInr)}
                    </span>
                    <div className="flex items-center gap-3 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => onNavigate('map', { destination: dest.name })}
                        className="text-slate-600 hover:text-sky-700 cursor-pointer"
                      >
                        Map
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('planner', { destination: dest.name })}
                        className="text-sky-700 hover:text-sky-800 cursor-pointer"
                      >
                        Plan trip →
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {activeDest && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            setActiveDest(null);
            onClearSelected?.();
          }}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden max-h-[90vh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative">
              <DestinationArtwork
                imageKey={activeDest.imageKey}
                imageUrl={activeDest.imageUrl}
                title={activeDest.name}
                subtitle={`${activeDest.region}, ${activeDest.country}`}
                coordinates={activeDest.coordinatesLabel}
                className="h-56 sm:h-64 w-full"
              />
              <button
                type="button"
                onClick={() => {
                  setActiveDest(null);
                  onClearSelected?.();
                }}
                aria-label="Close destination details"
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-900 flex items-center justify-center shadow cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 sm:p-8 overflow-y-auto space-y-5">
              <div>
                <p className="text-xs text-teal-700 font-medium">
                  {activeDest.category} · {activeDest.region}, {activeDest.country}
                </p>
                <h2 className="mt-1 font-display font-bold text-2xl text-slate-900">
                  {activeDest.name}
                </h2>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {activeDest.description}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 py-4 border-y border-slate-200 text-sm">
                <div>
                  <p className="text-xs text-slate-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-sky-600" /> Best time
                  </p>
                  <p className="font-semibold text-slate-900 mt-1">{activeDest.bestTime}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Suggested stay</p>
                  <p className="font-semibold text-slate-900 mt-1">{activeDest.recommendedDays} days</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Est. expenses</p>
                  <p className="font-mono font-semibold text-sky-700 mt-1 tabular-nums">
                    {formatINR(activeDest.estimatedCostInr)}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="font-display font-semibold text-sm text-slate-900 mb-2">
                  Popular Attractions
                </h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-700">
                  {activeDest.attractions.map((a) => (
                    <li key={a} className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      {a}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const name = activeDest.name;
                    setActiveDest(null);
                    onClearSelected?.();
                    onNavigate('planner', { destination: name });
                  }}
                  className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold cursor-pointer"
                >
                  Plan Trip Here
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const name = activeDest.name;
                    setActiveDest(null);
                    onClearSelected?.();
                    onNavigate('map', { destination: name });
                  }}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 hover:border-sky-400 text-slate-800 text-sm font-semibold cursor-pointer"
                >
                  View on Map
                </button>
                <button
                  type="button"
                  onClick={() => toggleSave(activeDest)}
                  className="px-4 py-2.5 rounded-xl text-teal-700 hover:bg-teal-50 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {savedIds.includes(activeDest.id) ? (
                    <>
                      <BookmarkCheck className="w-4 h-4" /> Saved
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-4 h-4" /> Save Destination
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
