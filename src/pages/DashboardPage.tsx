import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Calendar,
  ExternalLink,
  MapPin,
  MessageSquare,
  Plus,
  Star,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import {
  DESTINATIONS,
  FEATURED_HOTELS,
  resolveDestinationImageKey,
} from '../data/destinations.ts';
import { apiFetch, formatDateRange, formatINR, withAuthTokenUrl } from '../lib/api.ts';
import { DestinationArtwork } from '../components/DestinationArtwork.tsx';
import type { DashboardPayload, DestinationItem, PageId } from '../types.ts';

interface DashboardPageProps {
  onNavigate: (page: PageId, prefill?: { destination?: string; itineraryId?: string }) => void;
  onRefreshTrigger?: number;
}

export function DashboardPage({ onNavigate, onRefreshTrigger }: DashboardPageProps) {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingDestId, setSavingDestId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await apiFetch<DashboardPayload>('/api/dashboard');
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [onRefreshTrigger]);

  const handleRemoveSaved = async (destId: string) => {
    try {
      await apiFetch(`/api/saved-destinations/${encodeURIComponent(destId)}`, { method: 'DELETE' });
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove destination.');
    }
  };

  const handleToggleDestinationSave = async (dest: DestinationItem) => {
    if (!data) return;
    const isSaved = data.savedDestinations.some((s) => s.destinationId === dest.id);
    setSavingDestId(dest.id);
    try {
      if (isSaved) {
        await apiFetch(`/api/saved-destinations/${encodeURIComponent(dest.id)}`, { method: 'DELETE' });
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
        setNotice(`Saved ${dest.name} to your profile.`);
      }
      await loadDashboard();
      window.setTimeout(() => setNotice(''), 2400);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update saved destinations.');
    } finally {
      setSavingDestId(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12 space-y-6">
        <div className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-slate-100 animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-16">
        <div className="p-6 rounded-2xl border border-red-200 bg-red-50 text-red-800">
          <p className="font-semibold">Unable to load your dashboard</p>
          <p className="text-sm mt-1">{error || 'Please try again.'}</p>
          <button
            type="button"
            onClick={loadDashboard}
            className="mt-4 px-4 py-2 rounded-lg bg-red-700 text-white text-sm font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const discoverDestinations = DESTINATIONS.filter((d) => Boolean(d.imageUrl)).slice(0, 6);
  const savedIds = new Set(data.savedDestinations.map((s) => s.destinationId));

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 space-y-12 animate-fade-up">
      {/* Header / Welcome */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-slate-200">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="w-14 h-14 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center overflow-hidden shrink-0 border border-sky-200 cursor-pointer"
            title="View Profile"
          >
            {data.user.avatarUrl ? (
              <img
                src={withAuthTokenUrl(data.user.avatarUrl)}
                alt={data.user.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <UserIcon className="w-6 h-6" />
            )}
          </button>
          <div>
            <p className="text-sm text-teal-700 font-medium">
              Welcome back, {data.user.homeCity || 'Traveler'}
            </p>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
              Hello, {data.user.name.split(' ')[0]}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {data.user.preferences.travelStyle.length
                ? data.user.preferences.travelStyle.join(' · ')
                : 'Ready to plan your next trip'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            className="px-4 py-2.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            Ask AI Assistant
          </button>
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create New Trip
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-sm">
          {notice}
        </div>
      )}

      {/* Real Database Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Saved Trips</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {data.stats.tripCount}
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Total Estimated Budget</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-sky-700 tabular-nums">
            {formatINR(data.stats.totalEstimatedBudgetInr)}
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Saved Destinations</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {data.stats.savedCount}
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Generated Itineraries</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-teal-700 tabular-nums">
            {data.stats.itineraryCount}
          </p>
        </div>
      </div>

      {/* Upcoming Trips (with destination thumbnails) + Recent Itineraries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-xl text-slate-900">Upcoming Trips</h2>
            <button
              type="button"
              onClick={() => onNavigate('trips')}
              className="text-sm font-semibold text-sky-700 hover:text-sky-800 flex items-center gap-1 cursor-pointer"
            >
              Manage all
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {data.upcomingTrips.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center bg-slate-50/50">
              <p className="text-slate-700 font-medium">No saved trips yet</p>
              <p className="text-sm text-slate-500 mt-1">
                Use the Trip Planner or AI Assistant to create your first travel plan.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="mt-4 px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold cursor-pointer"
              >
                Plan First Trip
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {data.upcomingTrips.map((trip) => (
                <div
                  key={trip.id}
                  className="group rounded-2xl bg-white border border-slate-200 hover:border-sky-300 transition-colors overflow-hidden flex flex-col sm:flex-row"
                >
                  <DestinationArtwork
                    imageKey={resolveDestinationImageKey(trip.destination)}
                    title={trip.destination}
                    className="sm:w-36 h-36 sm:h-auto shrink-0"
                  />
                  <div className="p-4 sm:p-5 flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-medium text-teal-700">{trip.status}</span>
                        <span aria-hidden="true">·</span>
                        <span>{trip.travellers} traveller{trip.travellers > 1 ? 's' : ''}</span>
                        <span aria-hidden="true">·</span>
                        <span>From {trip.origin}</span>
                      </div>
                      <h3 className="mt-1 font-display font-semibold text-base text-slate-900">
                        {trip.title}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-sky-600" />
                          {trip.destination}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-sky-600" />
                          {formatDateRange(trip.startDate, trip.endDate)}
                        </span>
                      </div>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <p className="text-xs text-slate-500">Est. budget</p>
                      <p className="font-mono font-semibold text-base text-slate-900 tabular-nums">
                        {formatINR(trip.budgetInr)}
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigate('map', { destination: trip.destination })}
                        className="mt-1 text-xs font-medium text-sky-700 hover:underline cursor-pointer"
                      >
                        View on map
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-xl text-slate-900">Recent Itineraries</h2>
            <button
              type="button"
              onClick={() => onNavigate('itinerary')}
              className="text-sm font-semibold text-sky-700 hover:text-sky-800 flex items-center gap-1 cursor-pointer"
            >
              Open generator
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {data.recentItineraries.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center bg-slate-50/50">
              <p className="text-slate-700 font-medium">No itineraries saved</p>
              <p className="text-sm text-slate-500 mt-1">
                Generate a day-by-day AI schedule and save it to view anytime.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {data.recentItineraries.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => onNavigate('itinerary', { itineraryId: it.id })}
                  className="w-full text-left p-5 rounded-2xl bg-white border border-slate-200 hover:border-teal-300 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{it.daysCount} days</span>
                    <span aria-hidden="true">·</span>
                    <span>{it.travellers} guests</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatINR(it.budgetInr)}</span>
                  </div>
                  <h3 className="mt-1 font-display font-semibold text-base text-slate-900">
                    {it.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">{it.summary}</p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Saved Destinations */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-xl text-slate-900">Saved Destinations</h2>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="text-sm font-semibold text-sky-700 hover:text-sky-800 flex items-center gap-1 cursor-pointer"
          >
            Explore all
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {data.savedDestinations.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center bg-slate-50/50">
            <Bookmark className="w-5 h-5 text-slate-400 mx-auto" />
            <p className="mt-2 text-slate-700 font-medium">Bookmark places you want to visit</p>
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="mt-3 text-sm font-semibold text-sky-700 hover:underline cursor-pointer"
            >
              Browse Destination Explorer
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {data.savedDestinations.map((dest) => (
              <div
                key={dest.id}
                className="group bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col hover:border-sky-300 transition-colors"
              >
                <DestinationArtwork
                  imageKey={dest.imageKey}
                  title={dest.name}
                  subtitle={`${dest.country} · ${dest.bestTime}`}
                  className="aspect-[4/3] w-full"
                />
                <div className="p-4 flex-1 flex flex-col">
                  <div className="text-xs text-slate-500">
                    {dest.category} · {dest.country}
                  </div>
                  <h3 className="mt-1 font-display font-semibold text-base text-slate-900">
                    {dest.name}
                  </h3>
                  <div className="mt-auto pt-3 flex items-center justify-between border-t border-slate-100">
                    <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {formatINR(dest.estimatedCostInr)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigate('planner', { destination: dest.name })}
                        className="text-xs font-medium text-sky-700 hover:underline cursor-pointer"
                      >
                        Plan
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveSaved(dest.destinationId)}
                        aria-label={`Remove ${dest.name}`}
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Featured Hotels & Stays Gallery */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-teal-700">Sample Estimates · Not Live Inventory</p>
            <h2 className="font-display font-bold text-xl text-slate-900 mt-0.5">
              Recommended Hotels & Stays
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('hotels')}
            className="text-sm font-semibold text-sky-700 hover:text-sky-800 flex items-center gap-1 self-start sm:self-auto cursor-pointer"
          >
            Search all hotels
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURED_HOTELS.map((hotel) => (
            <article
              key={hotel.id}
              className="group bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col hover:border-sky-300 transition-colors"
            >
              <DestinationArtwork
                imageKey={hotel.imageKey}
                imageUrl={hotel.imageUrl}
                title={hotel.name}
                subtitle={hotel.destination}
                className="aspect-[4/3] w-full"
              />
              <div className="p-4 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 text-slate-900 font-semibold tabular-nums">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    {hotel.rating.toFixed(1)}
                    <span className="text-slate-400 font-normal">({hotel.reviewCount})</span>
                  </span>
                  <span className="text-amber-700 font-medium">Sample</span>
                </div>
                <h3 className="mt-1.5 font-display font-semibold text-[15px] text-slate-900 leading-snug">
                  {hotel.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {hotel.neighborhood} · {hotel.destination}
                </p>
                <p className="mt-2.5 text-xs text-slate-600 line-clamp-2 flex-1">
                  {hotel.facilities.join(' · ')}
                </p>
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {formatINR(hotel.pricePerNightInr)}
                      <span className="text-[11px] font-sans font-normal text-slate-500">/night</span>
                    </p>
                  </div>
                  <a
                    href={hotel.bookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-sky-700 hover:text-sky-800 inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    Check Live
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Popular Destinations Gallery */}
      <section className="space-y-4 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-sky-700">Visual Destination Guide</p>
            <h2 className="font-display font-bold text-xl text-slate-900 mt-0.5">
              Popular Destinations to Explore
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="text-sm font-semibold text-sky-700 hover:text-sky-800 flex items-center gap-1 self-start sm:self-auto cursor-pointer"
          >
            View full catalog
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {discoverDestinations.map((dest) => {
            const isSaved = savedIds.has(dest.id);
            return (
              <article
                key={dest.id}
                className="group bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col hover:border-teal-300 transition-colors"
              >
                <DestinationArtwork
                  imageKey={dest.imageKey}
                  imageUrl={dest.imageUrl}
                  title={dest.name}
                  subtitle={`${dest.region}, ${dest.country}`}
                  className="aspect-[4/3] w-full"
                />
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {dest.category} · {dest.bestTime}
                    </span>
                    <button
                      type="button"
                      disabled={savingDestId === dest.id}
                      onClick={() => handleToggleDestinationSave(dest)}
                      className={`inline-flex items-center gap-1 font-medium cursor-pointer ${
                        isSaved ? 'text-teal-700' : 'text-slate-500 hover:text-sky-700'
                      }`}
                    >
                      {isSaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                      {isSaved ? 'Saved' : 'Save'}
                    </button>
                  </div>
                  <h3 className="mt-1 font-display font-semibold text-base text-slate-900">
                    {dest.name}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 line-clamp-2 flex-1">
                    {dest.description}
                  </p>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      Est. {formatINR(dest.estimatedCostInr)}
                    </span>
                    <div className="flex items-center gap-3 font-semibold">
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
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
