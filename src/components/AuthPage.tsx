import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { api, setAuthToken } from '../api';
import type { User, UserProfile } from '../types';
import { FoodImage } from './FoodImage';

interface AuthPageProps {
  initialMode: 'login' | 'register';
  onBack: () => void;
  onAuthenticated: (user: User, profile: UserProfile) => void;
}

const AUTH_IMG = '/src/assets/images/meal_lunch_salad_1798186073773.jpg';

export function AuthPage({ initialMode, onBack, onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (mode === 'register' && fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await api.register({ fullName: fullName.trim(), email: email.trim(), password })
          : await api.login({ email: email.trim(), password });
      setAuthToken(res.token);
      onAuthenticated(res.user, res.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemo() {
    setError(null);
    setDemoSubmitting(true);
    try {
      const res = await api.startDemo();
      setAuthToken(res.token);
      onAuthenticated(res.user, res.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not initialize sample workspace.');
    } finally {
      setDemoSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F9F6] text-[#111915]">
      <div className="mx-auto grid min-h-screen max-w-6xl grid-cols-1 items-center gap-8 px-6 py-8 lg:grid-cols-12">
        <div className="lg:col-span-6 lg:pr-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5D53] hover:text-[#111915] cursor-pointer mb-8"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to home
          </button>

          <div className="rounded-2xl border border-[#DCE6DC] bg-white p-8">
            <div className="font-display text-lg font-bold text-[#143624]">NutriAI</div>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#111915]">
              {mode === 'login' ? 'Sign in to your account' : 'Create your NutriAI account'}
            </h1>
            <p className="mt-1.5 text-sm text-[#4B5D53]">
              {mode === 'login'
                ? 'Access your food diary, nutrition analytics, and saved diet plans.'
                : 'Set up your profile to calculate daily calorie and macronutrient targets.'}
            </p>

            {/* Interactive mode switch */}
            <div className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-[#EEF3EE] p-1">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(null); }}
                className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'login' ? 'bg-white text-[#111915] shadow-xs' : 'text-[#4B5D53] hover:text-[#111915]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(null); }}
                className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'register' ? 'bg-white text-[#111915] shadow-xs' : 'text-[#4B5D53] hover:text-[#111915]'
                }`}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-semibold text-[#334139] mb-1.5">
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ananya Rao"
                    autoComplete="name"
                    className="w-full rounded-lg border border-[#C5D4C5] bg-white px-3.5 py-2.5 text-sm text-[#111915] placeholder:text-[#7D8E84] focus:border-[#15803D] focus:outline-none"
                    required
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-[#334139] mb-1.5">
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="w-full rounded-lg border border-[#C5D4C5] bg-white px-3.5 py-2.5 text-sm text-[#111915] placeholder:text-[#7D8E84] focus:border-[#15803D] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-[#334139] mb-1.5">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  className="w-full rounded-lg border border-[#C5D4C5] bg-white px-3.5 py-2.5 text-sm text-[#111915] placeholder:text-[#7D8E84] focus:border-[#15803D] focus:outline-none"
                  required
                />
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800" role="alert">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === 'login' ? 'Sign in' : 'Create account'}
              </button>
            </form>

            <div className="mt-5 border-t border-[#DCE6DC] pt-5">
              <button
                type="button"
                onClick={handleDemo}
                disabled={demoSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#C5D4C5] bg-[#F6F9F6] px-4 py-2.5 text-sm font-semibold text-[#143624] hover:bg-[#EEF3EE] transition-colors cursor-pointer disabled:opacity-60"
              >
                {demoSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Continue with labeled sample data
              </button>
              <p className="mt-2.5 text-center text-xs text-[#66786E]">
                Creates a private sample profile pre-loaded with 7 days of demonstration meal logs.
              </p>
            </div>
          </div>
        </div>

        <div className="hidden lg:block lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-[#DCE6DC] bg-white">
            <div className="aspect-[4/3] w-full">
              <FoodImage
                src={AUTH_IMG}
                alt="Fresh quinoa and chickpea harvest bowl with avocado and herb dressing"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="p-6">
              <h2 className="font-display text-lg font-semibold text-[#111915]">
                Passwords secured with per-user salted hashing
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4B5D53]">
                Your profile, meal diary, and generated diet plans persist in SQLite and stay scoped
                strictly to your signed-in account.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
