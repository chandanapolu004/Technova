import { useState, type FormEvent } from 'react';
import { ArrowRight, ExternalLink, Info, Plane, Search } from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api.ts';
import type { FlightResult, PageId } from '../types.ts';

interface FlightsPageProps {
  onNavigate: (page: PageId) => void;
}

function futureDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export function FlightsPage({ onNavigate }: FlightsPageProps) {
  const [origin, setOrigin] = useState('Bengaluru');
  const [destination, setDestination] = useState('Goa');
  const [date, setDate] = useState(futureDate(18));
  const [passengers, setPassengers] = useState(2);
  const [sortBy, setSortBy] = useState<'price' | 'airline'>('price');
  const [results, setResults] = useState<FlightResult[]>([]);
  const [notice, setNotice] = useState('');
  const [isDemoData, setIsDemoData] = useState(false);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!origin.trim() || !destination.trim() || !date) {
      setError('Please enter departure city, destination city, and travel date.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        origin: origin.trim(),
        destination: destination.trim(),
        date,
        passengers: String(passengers),
      });
      const res = await apiFetch<{
        isDemoData: boolean;
        notice: string;
        results: FlightResult[];
      }>(`/api/search/flights?${qs.toString()}`);
      setResults(res.results);
      setIsDemoData(res.isDemoData);
      setNotice(res.notice);
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search flights.');
    } finally {
      setLoading(false);
    }
  };

  const sorted = [...results].sort((a, b) =>
    sortBy === 'price'
      ? a.totalPriceInr - b.totalPriceInr
      : a.airline.localeCompare(b.airline)
  );

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 space-y-8 animate-fade-up">
      <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-teal-700">Flight Finder</p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
            Search & compare flight fares
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('hotels')}
          className="text-sm font-semibold text-sky-700 hover:underline self-start sm:self-auto cursor-pointer"
        >
          Switch to Hotel Finder →
        </button>
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSearch}
        className="bg-white rounded-3xl border border-slate-200 p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end"
      >
        <div className="lg:col-span-3">
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Departure city</label>
          <input
            type="text"
            required
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            placeholder="Bengaluru"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30"
          />
        </div>
        <div className="lg:col-span-3">
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Destination city</label>
          <input
            type="text"
            required
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Goa"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Travel date</label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Passengers</label>
          <input
            type="number"
            min={1}
            max={9}
            required
            value={passengers}
            onChange={(e) => setPassengers(Math.max(1, Math.min(9, Number(e.target.value) || 1)))}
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
            {loading ? 'Searching…' : 'Search Flights'}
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
            <p className="font-semibold">Sample Demonstration Results — Not Live Airline Inventory</p>
            <p className="text-xs text-amber-900 mt-0.5">{notice}</p>
          </div>
        </div>
      )}

      {searched && sorted.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              {sorted.length} sample options for {passengers} passenger{passengers > 1 ? 's' : ''}
            </p>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setSortBy('price')}
                className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                  sortBy === 'price' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Lowest Fare
              </button>
              <button
                type="button"
                onClick={() => setSortBy('airline')}
                className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                  sortBy === 'airline' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Airline A–Z
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {sorted.map((f) => (
              <article
                key={f.id}
                className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-sky-300 transition-colors grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
              >
                <div className="md:col-span-3">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Plane className="w-3.5 h-3.5 text-sky-600" />
                    <span>{f.flightNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-700 font-medium">Demo Fare</span>
                  </div>
                  <p className="mt-1 font-display font-semibold text-base text-slate-900">{f.airline}</p>
                  <p className="text-xs text-slate-500">{f.provider}</p>
                </div>

                <div className="md:col-span-5 flex items-center gap-4">
                  <div>
                    <p className="font-mono font-semibold text-lg text-slate-900 tabular-nums">{f.departureTime}</p>
                    <p className="text-xs text-slate-500">{f.departureCity}</p>
                  </div>
                  <div className="flex-1 text-center">
                    <p className="text-xs text-slate-500 font-mono">{f.duration}</p>
                    <div className="h-px bg-slate-300 my-1 flex items-center justify-center">
                      <ArrowRight className="w-3 h-3 text-sky-600 bg-white px-0.5" />
                    </div>
                    <p className="text-xs text-teal-700 font-medium">{f.stops}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-semibold text-lg text-slate-900 tabular-nums">{f.arrivalTime}</p>
                    <p className="text-xs text-slate-500">{f.arrivalCity}</p>
                  </div>
                </div>

                <div className="md:col-span-4 flex flex-row md:flex-col items-center md:items-end justify-between gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100">
                  <div className="md:text-right">
                    <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                      {formatINR(f.totalPriceInr)}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {formatINR(f.pricePerPassengerInr)} / guest · {f.baggage}
                    </p>
                  </div>
                  <a
                    href={f.bookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    Check Live Fare
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {!searched && (
        <div className="p-10 rounded-3xl bg-sky-50/60 border border-sky-100 text-center space-y-2">
          <Plane className="w-6 h-6 text-sky-600 mx-auto" />
          <p className="font-display font-semibold text-slate-900">Ready to compare routes</p>
          <p className="text-sm text-slate-600 max-w-lg mx-auto">
            Enter your departure city, destination, date, and passengers above. Demonstration fares are shown when no live airline API provider is connected, with direct links to check current live fares.
          </p>
        </div>
      )}
    </div>
  );
}
