import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { apiFetch, getStoredToken, setStoredToken } from './lib/api.ts';
import type { DestinationItem, PageId, UserProfile } from './types.ts';
import { HomePage } from './pages/HomePage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { ExplorePage } from './pages/ExplorePage.tsx';
import { TripPlannerPage } from './pages/TripPlannerPage.tsx';
import { ItineraryPage } from './pages/ItineraryPage.tsx';
import { BudgetPage } from './pages/BudgetPage.tsx';
import { MyTripsPage } from './pages/MyTripsPage.tsx';
import { FlightsPage } from './pages/FlightsPage.tsx';
import { HotelsPage } from './pages/HotelsPage.tsx';
import { MapPage } from './pages/MapPage.tsx';
import { AssistantPage } from './pages/AssistantPage.tsx';

export default function App() {
  const [page, setPage] = useState<PageId>('home');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Cross-page navigation context
  const [exploreQuery, setExploreQuery] = useState('');
  const [selectedDest, setSelectedDest] = useState<DestinationItem | null>(null);
  const [plannerDestination, setPlannerDestination] = useState('');
  const [mapDestination, setMapDestination] = useState('');
  const [itineraryId, setItineraryId] = useState<string | undefined>(undefined);
  const [dashboardRefresh, setDashboardRefresh] = useState(0);

  // Restore existing authenticated session
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }
    apiFetch<{ user: UserProfile }>('/api/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  const navigate = (
    target: PageId,
    prefill?: { query?: string; destination?: string; itineraryId?: string }
  ) => {
    if (prefill?.query !== undefined) setExploreQuery(prefill.query);
    if (prefill?.destination !== undefined) {
      if (target === 'planner') setPlannerDestination(prefill.destination);
      if (target === 'map') setMapDestination(prefill.destination);
    }
    if (prefill?.itineraryId !== undefined) setItineraryId(prefill.itineraryId);
    setPage(target);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccess = (signedInUser: UserProfile, token: string) => {
    setStoredToken(token);
    setUser(signedInUser);
    setDashboardRefresh((n) => n + 1);
    navigate('dashboard');
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network failure on sign out
    }
    setStoredToken(null);
    setUser(null);
    navigate('home');
  };

  const primaryNav: Array<{ id: PageId; label: string }> = [
    { id: 'explore', label: 'Explore' },
    { id: 'planner', label: 'Planner' },
    { id: 'flights', label: 'Flights' },
    { id: 'map', label: 'Map' },
    { id: 'assistant', label: 'AI Chat' },
  ];

  const workspaceSubNav: Array<{ id: PageId; label: string }> = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'explore', label: 'Destinations' },
    { id: 'planner', label: 'Trip Planner' },
    { id: 'itinerary', label: 'Itineraries' },
    { id: 'budget', label: 'Budget' },
    { id: 'flights', label: 'Flights' },
    { id: 'hotels', label: 'Hotels' },
    { id: 'map', label: 'Map' },
    { id: 'trips', label: 'My Trips' },
    { id: 'assistant', label: 'AI Assistant' },
    { id: 'profile', label: 'Profile' },
  ];

  const showWorkspaceBar = page !== 'home' && page !== 'auth';

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Primary Top Bar Contract: [Brand title] — [5 concise nav links] — [1 primary action] */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="font-display font-bold text-lg tracking-tight text-slate-900 hover:text-sky-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            TripMate AI
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {primaryNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                  page === item.id
                    ? 'text-sky-700 border-sky-600'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate(user ? 'dashboard' : 'auth')}
              className="hidden md:inline-flex px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? 'Dashboard' : 'Get Started'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-5 py-4 space-y-1">
            {workspaceSubNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                  page === item.id ? 'bg-sky-50 text-sky-700' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-slate-100 mt-2">
              <button
                type="button"
                onClick={() => navigate(user ? 'profile' : 'auth')}
                className="w-full px-4 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold cursor-pointer"
              >
                {user ? `Account (${user.name.split(' ')[0]})` : 'Sign In / Sign Up'}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Secondary Workspace Navigation Bar inside app tools */}
      {showWorkspaceBar && (
        <div className="hidden md:block border-b border-slate-200 bg-slate-50/70">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 flex items-center gap-1 overflow-x-auto py-1.5">
            {workspaceSubNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  page === item.id
                    ? 'bg-white text-sky-700 shadow-sm border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {!authChecked && page !== 'home' ? (
          <div className="max-w-4xl mx-auto px-5 py-20 text-center text-sm text-slate-500">
            Loading TripMate AI…
          </div>
        ) : (
          <>
            {page === 'home' && (
              <HomePage
                isAuthenticated={Boolean(user)}
                onNavigate={navigate}
                onSelectDestination={(dest) => {
                  setSelectedDest(dest);
                  navigate('explore');
                }}
              />
            )}
            {page === 'auth' && <AuthPage onSuccess={handleAuthSuccess} />}
            {page === 'dashboard' &&
              (user ? (
                <DashboardPage onNavigate={navigate} onRefreshTrigger={dashboardRefresh} />
              ) : (
                <AuthPage onSuccess={handleAuthSuccess} />
              ))}
            {page === 'profile' &&
              (user ? (
                <ProfilePage
                  user={user}
                  onUserUpdated={setUser}
                  onLogout={handleLogout}
                  onNavigate={navigate}
                />
              ) : (
                <AuthPage onSuccess={handleAuthSuccess} />
              ))}
            {page === 'explore' && (
              <ExplorePage
                initialQuery={exploreQuery}
                selectedDestination={selectedDest}
                onClearSelected={() => setSelectedDest(null)}
                isAuthenticated={Boolean(user)}
                onNavigate={navigate}
              />
            )}
            {page === 'planner' && (
              <TripPlannerPage
                initialDestination={plannerDestination}
                homeCity={user?.homeCity}
                isAuthenticated={Boolean(user)}
                onNavigate={navigate}
                onTripSaved={() => setDashboardRefresh((n) => n + 1)}
              />
            )}
            {page === 'itinerary' && (
              <ItineraryPage
                selectedId={itineraryId}
                isAuthenticated={Boolean(user)}
                onNavigate={navigate}
              />
            )}
            {page === 'budget' && <BudgetPage isAuthenticated={Boolean(user)} />}
            {page === 'trips' && (
              <MyTripsPage isAuthenticated={Boolean(user)} onNavigate={navigate} />
            )}
            {page === 'flights' && <FlightsPage onNavigate={navigate} />}
            {page === 'hotels' && <HotelsPage onNavigate={navigate} />}
            {page === 'map' && <MapPage initialDestination={mapDestination} />}
            {page === 'assistant' && (
              <AssistantPage
                isAuthenticated={Boolean(user)}
                onNavigate={navigate}
                onPlanSaved={() => setDashboardRefresh((n) => n + 1)}
              />
            )}
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-slate-50/50 mt-auto">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <p className="font-display font-bold text-base text-slate-900">TripMate AI</p>
            <p className="text-xs text-slate-500 mt-1">
              Explore More. Plan Smarter. Travel Better.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
            <button type="button" onClick={() => navigate('explore')} className="hover:text-sky-700 cursor-pointer">
              Destinations
            </button>
            <button type="button" onClick={() => navigate('planner')} className="hover:text-sky-700 cursor-pointer">
              Trip Planner
            </button>
            <button type="button" onClick={() => navigate('flights')} className="hover:text-sky-700 cursor-pointer">
              Flights
            </button>
            <button type="button" onClick={() => navigate('hotels')} className="hover:text-sky-700 cursor-pointer">
              Hotels
            </button>
            <button type="button" onClick={() => navigate('budget')} className="hover:text-sky-700 cursor-pointer">
              Budget Calculator
            </button>
            <button type="button" onClick={() => navigate('map')} className="hover:text-sky-700 cursor-pointer">
              Map
            </button>
            <button type="button" onClick={() => navigate('assistant')} className="hover:text-sky-700 cursor-pointer">
              AI Assistant
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            © {new Date().getFullYear()} TripMate AI · Map data ©{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-slate-700"
            >
              OpenStreetMap
            </a>{' '}
            contributors
          </p>
        </div>
      </footer>
    </div>
  );
}
