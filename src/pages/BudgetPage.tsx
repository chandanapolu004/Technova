import { useEffect, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Check, RotateCcw } from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api.ts';
import type { BudgetBreakdown, TripRecord } from '../types.ts';

interface BudgetPageProps {
  isAuthenticated: boolean;
}

const DEFAULT_BUDGET: BudgetBreakdown = {
  transportation: 10000,
  hotel: 15000,
  food: 7500,
  activities: 5000,
  other: 2500,
};

const COLORS = ['#0284c7', '#0d9488', '#38bdf8', '#14b8a6', '#94a3b8'];

export function BudgetPage({ isAuthenticated }: BudgetPageProps) {
  const [breakdown, setBreakdown] = useState<BudgetBreakdown>(DEFAULT_BUDGET);
  const [travellers, setTravellers] = useState(2);
  const [days, setDays] = useState(4);
  const [trips, setTrips] = useState<TripRecord[]>([]);
  const [selectedTripId, setSelectedTripId] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return;
    apiFetch<{ trips: TripRecord[] }>('/api/trips')
      .then((res) => setTrips(res.trips))
      .catch(() => {
        // non-blocking
      });
  }, [isAuthenticated]);

  const handleLoadTrip = (tripId: string) => {
    setSelectedTripId(tripId);
    const t = trips.find((x) => x.id === tripId);
    if (!t) return;
    setBreakdown(t.budgetBreakdown);
    setTravellers(t.travellers);
    const d1 = new Date(t.startDate);
    const d2 = new Date(t.endDate);
    if (!Number.isNaN(d1.getTime()) && !Number.isNaN(d2.getTime()) && d2 >= d1) {
      setDays(Math.max(1, Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1));
    }
  };

  const total =
    breakdown.transportation +
    breakdown.hotel +
    breakdown.food +
    breakdown.activities +
    breakdown.other;

  const perPerson = total / Math.max(1, travellers);
  const perDay = total / Math.max(1, days);

  const chartData = [
    { name: 'Transportation', value: breakdown.transportation },
    { name: 'Hotel & Stay', value: breakdown.hotel },
    { name: 'Food & Dining', value: breakdown.food },
    { name: 'Activities', value: breakdown.activities },
    { name: 'Other Expenses', value: breakdown.other },
  ].filter((d) => d.value > 0);

  const updateField = (key: keyof BudgetBreakdown, value: number) => {
    setBreakdown((prev) => ({ ...prev, [key]: Math.max(0, Math.round(value) || 0) }));
  };

  const handleSaveToTrip = async () => {
    if (!selectedTripId) return;
    setSaving(true);
    setSavedNotice('');
    try {
      await apiFetch(`/api/trips/${encodeURIComponent(selectedTripId)}`, {
        method: 'PUT',
        body: JSON.stringify({ budgetInr: total, budgetBreakdown: breakdown, travellers }),
      });
      setSavedNotice('Updated trip budget in My Trips.');
      window.setTimeout(() => setSavedNotice(''), 2500);
    } finally {
      setSaving(false);
    }
  };

  const fields: Array<{ key: keyof BudgetBreakdown; label: string; max: number; desc: string }> = [
    { key: 'transportation', label: 'Transportation', max: 120000, desc: 'Flights, trains, cabs, local rentals' },
    { key: 'hotel', label: 'Hotel & Accommodation', max: 150000, desc: 'Nights stayed, resort fees, taxes' },
    { key: 'food', label: 'Food & Dining', max: 60000, desc: 'Meals, cafés, local specialties' },
    { key: 'activities', label: 'Activities & Entry Tickets', max: 60000, desc: 'Tours, safaris, monuments, guides' },
    { key: 'other', label: 'Other Expenses', max: 40000, desc: 'SIM card, insurance, shopping, buffer' },
  ];

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 space-y-8 animate-fade-up">
      <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-teal-700">Budget Calculator</p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
            Estimate your trip expenses in INR
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setBreakdown(DEFAULT_BUDGET);
            setTravellers(2);
            setDays(4);
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-sky-700 cursor-pointer self-start sm:self-auto"
        >
          <RotateCcw className="w-4 h-4" />
          Reset defaults
        </button>
      </div>

      {isAuthenticated && trips.length > 0 && (
        <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-sm font-medium text-slate-700">Sync with saved trip:</label>
            <select
              value={selectedTripId}
              onChange={(e) => handleLoadTrip(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            >
              <option value="">Choose a trip…</option>
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.destination})
                </option>
              ))}
            </select>
          </div>
          {selectedTripId && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveToTrip}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {savedNotice ? <Check className="w-4 h-4" /> : null}
              {saving ? 'Saving…' : savedNotice || 'Save to Trip'}
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-2 gap-4 pb-5 border-b border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Travellers</label>
              <input
                type="number"
                min={1}
                max={30}
                value={travellers}
                onChange={(e) => setTravellers(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Trip duration (days)</label>
              <input
                type="number"
                min={1}
                max={60}
                value={days}
                onChange={(e) => setDays(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 font-mono text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-5">
            {fields.map((f, idx) => (
              <div key={f.key} className="space-y-1.5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: COLORS[idx] }}
                      />
                      <label className="text-sm font-medium text-slate-900">{f.label}</label>
                    </div>
                    <p className="text-xs text-slate-500 pl-4.5">{f.desc}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-slate-400 font-mono">₹</span>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={breakdown[f.key]}
                      onChange={(e) => updateField(f.key, Number(e.target.value))}
                      className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono text-sm text-right tabular-nums"
                    />
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={f.max}
                  step={500}
                  value={Math.min(f.max, breakdown[f.key])}
                  onChange={(e) => updateField(f.key, Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Total & Chart */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-xs font-medium text-slate-500">Total Estimated Trip Cost</p>
            <p className="mt-1 font-mono text-3xl sm:text-4xl font-bold text-slate-900 tabular-nums">
              {formatINR(total)}
            </p>
            <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Per traveller</p>
                <p className="font-mono font-semibold text-sky-700 mt-0.5 tabular-nums">
                  {formatINR(perPerson)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Per day (group)</p>
                <p className="font-mono font-semibold text-teal-700 mt-0.5 tabular-nums">
                  {formatINR(perDay)}
                </p>
              </div>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={86}
                  paddingAngle={2}
                >
                  {chartData.map((entry, idx) => (
                    <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2 text-xs">
            {fields.map((f, idx) => {
              const pct = total > 0 ? Math.round((breakdown[f.key] / total) * 100) : 0;
              return (
                <div key={f.key} className="flex items-center justify-between text-slate-600">
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{ backgroundColor: COLORS[idx] }}
                    />
                    {f.label}
                  </span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatINR(breakdown[f.key])} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
