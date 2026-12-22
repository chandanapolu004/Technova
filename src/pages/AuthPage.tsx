import { useState, type FormEvent } from 'react';
import { ArrowRight, Compass, KeyRound, Mail, User as UserIcon } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { UserProfile } from '../types.ts';

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';

interface AuthPageProps {
  onSuccess: (user: UserProfile, token: string) => void;
}

export function AuthPage({ onSuccess }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [homeCity, setHomeCity] = useState('Bengaluru');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [issuedCodeHint, setIssuedCodeHint] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const resetFeedback = () => {
    setError('');
    setStatusMessage('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    resetFeedback();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), password }),
        });
        onSuccess(res.user, res.token);
      } else if (mode === 'signup') {
        if (name.trim().length < 2) {
          setError('Please enter your full name.');
          setLoading(false);
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        const res = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/signup', {
          method: 'POST',
          body: JSON.stringify({ name: name.trim(), email: email.trim(), password, homeCity: homeCity.trim() }),
        });
        onSuccess(res.user, res.token);
      } else if (mode === 'forgot') {
        const res = await apiFetch<{ message: string; resetCode?: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim() }),
        });
        setStatusMessage(res.message);
        if (res.resetCode) {
          setIssuedCodeHint(res.resetCode);
          setResetCode(res.resetCode);
        }
        setMode('reset');
      } else if (mode === 'reset') {
        const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), resetCode: resetCode.trim(), newPassword }),
        });
        setStatusMessage(res.message);
        setPassword('');
        setNewPassword('');
        setIssuedCodeHint('');
        setMode('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    resetFeedback();
    setLoading(true);
    try {
      const res = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/demo', {
        method: 'POST',
      });
      onSuccess(res.user, res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start demo session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-14 sm:py-20 animate-fade-up">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        {/* Left editorial panel */}
        <div className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-sky-600 via-sky-500 to-teal-500 text-white p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-sky-100 text-sm font-medium">
              <Compass className="w-4 h-4" />
              <span>TripMate AI Account</span>
            </div>
            <h1 className="mt-4 font-display font-bold text-3xl tracking-tight leading-tight">
              Your private travel workspace, always ready.
            </h1>
            <p className="mt-4 text-sky-50/90 text-[15px] leading-relaxed">
              Sign in to save trips, edit day-by-day AI itineraries, bookmark favorite destinations, keep chat history private to your profile, and track budgets in INR.
            </p>
          </div>
          <div className="mt-10 pt-6 border-t border-white/20 text-sm text-sky-50/90 space-y-2">
            <p className="font-medium text-white">Local Persistence Notice</p>
            <p className="text-xs leading-relaxed text-sky-100">
              Passwords are stored with salted scrypt hashing and every trip, itinerary, saved destination, uploaded file, and chat thread is scoped strictly to your authenticated user ID.
            </p>
          </div>
        </div>

        {/* Right auth card */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-7 sm:p-10">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit mb-8">
            <button
              type="button"
              onClick={() => { setMode('login'); resetFeedback(); }}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('signup'); resetFeedback(); }}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                mode === 'signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="font-display font-bold text-2xl text-slate-900">
            {mode === 'login' && 'Welcome back'}
            {mode === 'signup' && 'Create your traveler profile'}
            {mode === 'forgot' && 'Reset your password'}
            {mode === 'reset' && 'Set a new password'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {mode === 'login' && 'Enter your email and password to open your dashboard.'}
            {mode === 'signup' && 'Start planning trips smarter with personalized AI recommendations.'}
            {mode === 'forgot' && 'Enter your registered email to receive a password reset code.'}
            {mode === 'reset' && 'Enter the reset code and choose a strong new password.'}
          </p>

          {error && (
            <div className="mt-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
              {error}
            </div>
          )}

          {statusMessage && (
            <div className="mt-5 px-4 py-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-sm">
              <p>{statusMessage}</p>
              {issuedCodeHint && (
                <p className="mt-2 font-mono text-xs bg-white px-2.5 py-1.5 rounded border border-teal-200 inline-block">
                  Reset code: {issuedCodeHint}
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Full name</label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Priya Sharma"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Home city</label>
                  <input
                    type="text"
                    value={homeCity}
                    onChange={(e) => setHomeCity(e.target.value)}
                    placeholder="Bengaluru"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Email address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                />
              </div>
            </div>

            {(mode === 'login' || mode === 'signup') && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-sm font-medium text-slate-700">Password</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => { setMode('forgot'); resetFeedback(); }}
                      className="text-xs font-medium text-sky-700 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                  />
                </div>
              </div>
            )}

            {mode === 'reset' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Reset code</label>
                  <input
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="Paste reset code"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">New password</label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 px-5 py-3 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-sky-300 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? 'Please wait…' : (
                <>
                  {mode === 'login' && 'Sign In'}
                  {mode === 'signup' && 'Create Account'}
                  {mode === 'forgot' && 'Send Reset Code'}
                  {mode === 'reset' && 'Update Password'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {(mode === 'login' || mode === 'signup') && (
            <div className="mt-6 pt-6 border-t border-slate-200">
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={loading}
                className="w-full px-5 py-2.5 rounded-xl border border-teal-200 bg-teal-50/60 hover:bg-teal-50 text-teal-800 text-sm font-semibold transition-colors cursor-pointer"
              >
                Explore with Sample Traveler Account (Aarav Mehta)
              </button>
              <p className="mt-2 text-center text-xs text-slate-500">
                Pre-loaded with sample trips, itineraries, and saved destinations so you can try everything immediately.
              </p>
            </div>
          )}

          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => { setMode('login'); resetFeedback(); }}
              className="mt-5 text-sm font-medium text-sky-700 hover:underline cursor-pointer"
            >
              ← Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
