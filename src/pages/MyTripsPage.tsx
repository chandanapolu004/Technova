import { useEffect, useState, type FormEvent } from 'react';
import { Calendar, Edit3, MapPin, Plus, Trash2, Users, X } from 'lucide-react';
import { apiFetch, formatDateRange, formatINR } from '../lib/api.ts';
import type { PageId, TripRecord } from '../types.ts';

interface MyTripsPageProps {
  isAuthenticated: boolean;
  onNavigate: (page: PageId, prefill?: { destination?: string }) => void;
}

export function MyTripsPage({ isAuthenticated, onNavigate }: MyTripsPageProps) {
  const [trips, setTrips] = useState<TripRecord[]>([]);
  const [filter, setFilter] = useState<'All' | TripRecord['status']>('All');
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<TripRecord | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadTrips = async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ trips: TripRecord[] }>('/api/trips');
      setTrips(res.trips);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load trips.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrips();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/trips/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setTrips((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete trip.');
    }
  };

  const handleUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ trip: TripRecord }>(`/api/trips/${encodeURIComponent(editing.id)}`, {
        method: 'PUT',
        body: JSON.stringify(editing),
      });
      setTrips((prev) => prev.map((t) => (t.id === res.trip.id ? res.trip : t)));
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update trip.');
    } finally {
      setSaving(false);
    }
  };

  const visible = filter === 'All' ? trips : trips.filter((t) => t.status === filter);

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 space-y-8 animate-fade-up">
      <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-teal-700">My Trips</p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
            Manage saved trips
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('planner')}
          className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold inline-flex items-center gap-2 self-start cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Trip
        </button>
      </div>

      {!isAuthenticated ? (
        <div className="p-12 rounded-2xl border border-dashed border-slate-300 text-center bg-slate-50">
          <p className="font-display font-semibold text-slate-900">Sign in to view and manage your private trips</p>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="mt-4 px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold cursor-pointer"
          >
            Sign In
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
            {(['All', 'Planning', 'Confirmed', 'Completed'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setFilter(status)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  filter === status ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {error && (
            <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
              {error}
            </div>
          )}

          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((n) => (
                <div key={n} className="h-32 rounded-2xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <div className="p-12 rounded-2xl border border-dashed border-slate-300 text-center bg-slate-50">
              <p className="text-slate-700 font-medium">No trips in this view</p>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="mt-4 px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold cursor-pointer"
              >
                Plan a Trip
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {visible.map((trip) => (
                <article
                  key={trip.id}
                  className="p-6 rounded-3xl bg-white border border-slate-200 flex flex-col justify-between gap-4 hover:border-sky-300 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-teal-700">{trip.status}</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatINR(trip.budgetInr)}
                      </span>
                    </div>
                    <h2 className="mt-2 font-display font-bold text-xl text-slate-900">{trip.title}</h2>
                    <div className="mt-2 space-y-1 text-sm text-slate-600">
                      <p className="flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-sky-600 shrink-0" />
                        {trip.origin} → {trip.destination}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-sky-600 shrink-0" />
                        {formatDateRange(trip.startDate, trip.endDate)}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-sky-600 shrink-0" />
                        {trip.travellers} traveller{trip.travellers > 1 ? 's' : ''}
                      </p>
                    </div>
                    {trip.notes && (
                      <p className="mt-3 text-xs text-slate-500 leading-relaxed line-clamp-2">
                        {trip.notes}
                      </p>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('map', { destination: trip.destination })}
                      className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                    >
                      View on Map
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing(trip)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-sky-300 text-xs font-medium text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(trip.id)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-red-300 hover:text-red-700 text-xs font-medium text-slate-600 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* Edit Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={handleUpdate}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-xl text-slate-900">Edit Trip</h2>
              <button type="button" onClick={() => setEditing(null)} className="p-1.5 text-slate-500 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Trip Title</label>
              <input
                type="text"
                required
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Origin</label>
                <input
                  type="text"
                  value={editing.origin}
                  onChange={(e) => setEditing({ ...editing, origin: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Destination</label>
                <input
                  type="text"
                  required
                  value={editing.destination}
                  onChange={(e) => setEditing({ ...editing, destination: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Start Date</label>
                <input
                  type="date"
                  required
                  value={editing.startDate}
                  onChange={(e) => setEditing({ ...editing, startDate: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">End Date</label>
                <input
                  type="date"
                  required
                  value={editing.endDate}
                  onChange={(e) => setEditing({ ...editing, endDate: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Travellers</label>
                <input
                  type="number"
                  min={1}
                  value={editing.travellers}
                  onChange={(e) => setEditing({ ...editing, travellers: Math.max(1, Number(e.target.value) || 1) })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
                <select
                  value={editing.status}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value as TripRecord['status'] })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="Planning">Planning</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Total Budget (INR)</label>
              <input
                type="number"
                min={0}
                value={editing.budgetInr}
                onChange={(e) => setEditing({ ...editing, budgetInr: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Notes</label>
              <textarea
                rows={3}
                value={editing.notes}
                onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold cursor-pointer"
              >
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
