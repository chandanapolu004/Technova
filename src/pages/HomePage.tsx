import { useState, type FormEvent } from 'react';
import { ArrowRight, Compass, MapPin, MessageSquare, Search } from 'lucide-react';
import { DESTINATIONS, IMAGE_ASSETS } from '../data/destinations.ts';
import { formatINR } from '../lib/api.ts';
import { DestinationArtwork } from '../components/DestinationArtwork.tsx';
import type { DestinationItem, PageId } from '../types.ts';

interface HomePageProps {
  isAuthenticated: boolean;
  onNavigate: (page: PageId, prefill?: { query?: string; destination?: string }) => void;
  onSelectDestination: (dest: DestinationItem) => void;
}

export function HomePage({ isAuthenticated, onNavigate, onSelectDestination }: HomePageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const popular = DESTINATIONS.filter((d) => d.popular);
  const featured = DESTINATIONS.slice(6, 9);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    onNavigate('explore', { query: searchQuery.trim() });
  };

  return (
    <div className="animate-fade-up">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-slate-900">
        <img
          src={IMAGE_ASSETS.hero}
          alt="Sunlit coastal bay with turquoise water and whitewashed villas"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-slate-900/55 via-slate-900/45 to-slate-900/75"
          aria-hidden="true"
        />
        <div className="relative max-w-6xl mx-auto px-5 sm:px-8 pt-20 pb-24 sm:pt-28 sm:pb-32">
          <div className="max-w-2xl">
            <p className="text-sky-100 text-sm font-medium tracking-wide mb-4">
              Explore More · Plan Smarter · Travel Better
            </p>
            <h1
              className="font-display font-bold text-white tracking-tight leading-[1.08]"
              style={{ fontSize: 'clamp(2.35rem, 4.8vw, 3.85rem)', textWrap: 'balance' }}
            >
              Thoughtful journeys, mapped and budgeted in minutes.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-sky-50/90 leading-relaxed max-w-xl">
              TripMate AI pairs conversational travel planning with interactive maps, day-by-day itineraries, and realistic Indian Rupee cost estimates.
            </p>
          </div>

          {/* Primary Search Bar */}
          <form
            onSubmit={handleSearch}
            className="mt-9 max-w-2xl bg-white rounded-2xl p-2 shadow-xl shadow-slate-900/20 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <div className="flex items-center gap-3 flex-1 px-3 py-2">
              <Search className="w-5 h-5 text-sky-600 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Where do you want to travel?"
                aria-label="Where do you want to travel?"
                className="w-full text-slate-900 placeholder:text-slate-400 text-[15px] bg-transparent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-2 cursor-pointer"
            >
              Explore Places
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-sky-50/90">
            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'auth')}
              className="underline underline-offset-4 hover:text-white transition-colors font-medium cursor-pointer whitespace-nowrap"
            >
              {isAuthenticated ? 'Open My Dashboard' : 'Get Started Free'}
            </button>
            <span aria-hidden="true" className="text-sky-200/60">·</span>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5"
            >
              <MessageSquare className="w-4 h-4" />
              Ask AI Travel Assistant
            </button>
            <span aria-hidden="true" className="text-sky-200/60">·</span>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Build an Itinerary
            </button>
          </div>
        </div>
      </section>

      {/* Popular Destinations */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-sm font-medium text-teal-700">Popular Destinations</p>
            <h2 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
              Curated escapes across India and beyond
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="text-sm font-semibold text-sky-700 hover:text-sky-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all destinations
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {popular.map((dest) => (
            <button
              key={dest.id}
              type="button"
              onClick={() => onSelectDestination(dest)}
              className="group text-left bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-sky-300 hover:shadow-lg hover:shadow-sky-900/5 transition-all cursor-pointer flex flex-col"
            >
              <DestinationArtwork
                imageKey={dest.imageKey}
                imageUrl={dest.imageUrl}
                title={dest.name}
                subtitle={`${dest.region}, ${dest.country}`}
                coordinates={dest.coordinatesLabel}
                className="aspect-[4/3] w-full"
              />
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>{dest.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{dest.country}</span>
                  <span aria-hidden="true">·</span>
                  <span>{dest.bestTime}</span>
                </div>
                <h3 className="mt-1.5 font-display font-semibold text-lg text-slate-900 group-hover:text-sky-700 transition-colors">
                  {dest.name}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed line-clamp-2 flex-1">
                  {dest.description}
                </p>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-sm">
                  <span className="text-slate-500">Est. from</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatINR(dest.estimatedCostInr)}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Explore More Destinations Strip */}
      <section className="bg-sky-50/70 border-y border-sky-100">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-sm font-medium text-sky-700">Explore More</p>
              <h2 className="mt-1 font-display font-bold text-2xl text-slate-900 tracking-tight">
                Seasonal picks worth saving
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="text-sm font-semibold text-teal-700 hover:text-teal-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MapPin className="w-4 h-4" />
              Open Interactive Map
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {featured.map((dest) => (
              <button
                key={dest.id}
                type="button"
                onClick={() => onSelectDestination(dest)}
                className="group text-left bg-white rounded-2xl border border-sky-100 overflow-hidden hover:border-teal-300 transition-colors cursor-pointer"
              >
                <DestinationArtwork
                  imageKey={dest.imageKey}
                  title={dest.name}
                  subtitle={`${dest.recommendedDays} days · Est. ${formatINR(dest.estimatedCostInr)}`}
                  coordinates={dest.coordinatesLabel}
                  className="h-44 w-full"
                />
                <div className="p-4 flex items-center justify-between text-xs text-slate-600">
                  <span>{dest.attractions[0]}</span>
                  <span className="font-medium text-sky-700">View details →</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose TripMate AI */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-20">
        <div className="max-w-xl mb-12">
          <p className="text-sm font-medium text-teal-700">Why Choose TripMate AI</p>
          <h2 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
            One calm workspace from first idea to packed suitcase
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10">
          {[
            {
              num: '01',
              title: 'Conversational planning that asks smart questions',
              desc: 'Chat in plain language—or upload a ticket PDF or travel photo—and get destination ideas, food tips, and rupee budgets tailored to your dates.',
              action: 'Open AI Assistant',
              target: 'assistant' as PageId,
            },
            {
              num: '02',
              title: 'Day-by-day itineraries with honest INR math',
              desc: 'Break every trip into morning, afternoon, and evening activities paired with transport, hotel, food, and miscellaneous expense calculators.',
              action: 'Plan a Trip',
              target: 'planner' as PageId,
            },
            {
              num: '03',
              title: 'Transparent flight and hotel comparisons',
              desc: 'Compare fares and stays in Indian Rupees with external booking links. Sample demonstration results are always clearly labelled.',
              action: 'Compare Flights & Hotels',
              target: 'flights' as PageId,
            },
            {
              num: '04',
              title: 'Interactive maps with curated highlights',
              desc: 'Inspect destination pins, browse key attractions and stays, and open route directions straight from your trip workspace.',
              action: 'Launch Map',
              target: 'map' as PageId,
            },
          ].map((item) => (
            <div key={item.num} className="pt-6 border-t border-slate-200 flex flex-col">
              <span className="font-mono text-xs font-medium text-sky-700">{item.num}.</span>
              <h3 className="mt-2 font-display font-semibold text-xl text-slate-900">
                {item.title}
              </h3>
              <p className="mt-2.5 text-[15px] text-slate-600 leading-relaxed flex-1">
                {item.desc}
              </p>
              <button
                type="button"
                onClick={() => onNavigate(item.target)}
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:text-sky-800 self-start cursor-pointer"
              >
                {item.action}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Get Started Banner */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pb-24">
        <div className="rounded-3xl bg-gradient-to-br from-sky-600 to-teal-600 text-white p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 text-sky-100 text-sm font-medium mb-3">
              <Compass className="w-4 h-4" />
              <span>Ready for your next escape?</span>
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
              Start saving trips, budgets, and AI itineraries in one place.
            </h2>
            <p className="mt-2.5 text-sky-50/90 text-[15px] leading-relaxed">
              Create your private traveler account or step inside with the pre-loaded sample profile to explore every tool.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? 'planner' : 'auth')}
              className="px-6 py-3 rounded-xl bg-white text-sky-700 hover:bg-sky-50 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              Get Started
            </button>
            <button
              type="button"
              onClick={() => onNavigate('budget')}
              className="px-6 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              Try Budget Calculator
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
