import { useState, type FormEvent } from 'react';
import { Building2, ExternalLink, Info, Search, Star } from 'lucide-react';
import { FEATURED_HOTELS } from '../data/destinations.ts';
import { apiFetch, formatINR } from '../lib/api.ts';
import { DestinationArtwork } from '../components/DestinationArtwork.tsx';
import type { HotelResult, PageId } from '../types.ts';

interface HotelsPageProps {
  onNavigate: (page: PageId, prefill?: { destination?: string }) => void;
}

function futureDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export function HotelsPage({ onNavigate }: HotelsPageProps) {
  const [destination, setDestination] = useState('Kerala');
  const [checkIn, setCheckIn] = useState(futureDate(18));
  const [checkOut, setCheckOut] = useState(futureDate(21));
  const [guests, setGuests] = useState(2);
  const [sortBy, setSortBy] = useState<'price' | 'rating'>('price');
  const [results, setResults] = useState<HotelResult[]>([]);
  const [notice, setNotice] = useState('');
  const [isDemoData, setIsDemoData] = useState(false);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!destination.trim() || !checkIn || !checkOut) {
      setError('Please enter destination, check-in, and check-out dates.');
      return;
    }
    if (new Date(checkOut) <= new Date(checkIn)) {
      setError('Check-out date must be after check-in date.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        destination: destination.trim(),
        checkIn,
        checkOut,
        guests: String(guests),
      });
      const res = await apiFetch<{
        isDemoData: boolean;
        notice: string;
        results: HotelResult[];
      }>(`/api/search/hotels?${qs.toString()}`);
      setResults(res.results);
      setIsDemoData(res.isDemoData);
      setNotice(res.notice);
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search hotels.');
    } finally {
      setLoading(false);
    }
  };

  const sorted = [...results].sort((a, b) =>
    sortBy === 'price'
      ? a.pricePerNightInr - b.pricePerNightInr
      : b.rating - a.rating
  );

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 space-y-8 animate-fade-up">
      <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-teal-700">Hotel Finder</p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
            Compare stays & INR estimates
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('flights')}
          className="text-sm font-semibold text-sky-700 hover:underline self-start sm:self-auto cursor-pointer"
        >
          Switch to Flight Finder →
        </button>
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSearch}
        className="bg-white rounded-3xl border border-slate-200 p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end"
      >
        <div className="lg:col-span-4">
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Destination</label>
          <input
            type="text"
            required
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Kerala, Jaipur, Goa…"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Check-in</label>
          <input
            type="date"
            required
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Check-out</label>
          <input
            type="date"
            required
            min={checkIn}
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Guests</label>
          <input
            type="number"
            min={1}
            max={12}
            required
            value={guests}
            onChange={(e) => setGuests(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
          />
        </div>
        <div className="lg:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-sky-300 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Search className="w-4 h-4" />
            {loading ? 'Searching…' : 'Search Hotels'}
          </button>
        </div>
      </form>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          {error}
        </div>
      )}

      {searched && isDemoData && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-sm flex items-start gap-3">
          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Sample Demonstration Stays — Not Live Room Availability</p>
            <p className="text-xs text-amber-900 mt-0.5">{notice}</p>
          </div>
        </div>
      )}

      {searched && sorted.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              {sorted.length} sample stays · {sorted[0].nights} night{sorted[0].nights > 1 ? 's' : ''} · {guests} guest{guests > 1 ? 's' : ''}
            </p>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setSortBy('price')}
                className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                  sortBy === 'price' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Lowest Price
              </button>
              <button
                type="button"
                onClick={() => setSortBy('rating')}
                className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                  sortBy === 'rating' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Top Rated
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sorted.map((h) => (
              <article
                key={h.id}
                className="group bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col hover:border-sky-300 transition-colors"
              >
                <DestinationArtwork
                  imageKey={h.imageKey}
                  title={h.name}
                  subtitle={h.neighborhood}
                  className="aspect-[4/3] w-full"
                />
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 text-slate-900 font-semibold tabular-nums">
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      {h.rating.toFixed(1)}
                      <span className="text-slate-400 font-normal">({h.reviewCount})</span>
                    </span>
                    <span className="text-amber-700 font-medium">Sample Estimate</span>
                  </div>
                  <h2 className="mt-1.5 font-display font-semibold text-base text-slate-900 leading-snug">
                    {h.name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {h.neighborhood} · {h.roomType}
                  </p>
                  <p className="mt-3 text-xs text-slate-600 flex-1">
                    {h.facilities.join(' · ')}
                  </p>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-end justify-between gap-2">
                    <div>
                      <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                        {formatINR(h.pricePerNightInr)}
                        <span className="text-xs font-sans font-normal text-slate-500"> / night</span>
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        Total est. {formatINR(h.totalPriceInr)} · {h.provider}
                      </p>
                    </div>
                    <a
                      href={h.bookingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      Check Live
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {!searched && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-teal-50/60 border border-teal-100 flex items-start gap-3">
            <Building2 className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-display font-semibold text-sm text-slate-900">
                Sample Featured Stays (Demonstration Estimates)
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Browse sample stays below or search any destination above to compare estimated INR rates. Live availability requires connecting a hotel API provider.
              </p>
            </div>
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
                  <h2 className="mt-1.5 font-display font-semibold text-[15px] text-slate-900 leading-snug">
                    {hotel.name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {hotel.neighborhood} · {hotel.destination}
                  </p>
                  <p className="mt-2.5 text-xs text-slate-600 flex-1">
                    {hotel.facilities.join(' · ')}
                  </p>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {formatINR(hotel.pricePerNightInr)}
                      <span className="text-[11px] font-sans font-normal text-slate-500">/night</span>
                    </p>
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
        </div>
      )}
    </div>
  );
}
