import { useState } from 'react';
import {
  BookOpen,
  Calendar,
  Camera,
  LayoutDashboard,
  LogOut,
  Menu,
  PieChart,
  User as UserIcon,
  Utensils,
  X,
} from 'lucide-react';
import { api, setAuthToken, todayIso } from './api';
import { AnalysisView } from './components/AnalysisView';
import { AuthPage } from './components/AuthPage';
import { DashboardView } from './components/DashboardView';
import { DietPlannerView } from './components/DietPlannerView';
import { FoodDiaryView } from './components/FoodDiaryView';
import { FoodScannerView } from './components/FoodScannerView';
import { LandingPage } from './components/LandingPage';
import { OnboardingPage } from './components/OnboardingPage';
import { ProfileView } from './components/ProfileView';
import type { AppRoute, User, UserProfile } from './types';

type Surface = 'landing' | 'auth' | 'onboarding' | 'app';

const NAV_ITEMS: Array<{ id: AppRoute; label: string; title: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', title: 'Dashboard', icon: LayoutDashboard },
  { id: 'scanner', label: 'Food scanner', title: 'AI food scanner', icon: Camera },
  { id: 'analysis', label: 'Nutrition', title: 'Nutrition analysis', icon: PieChart },
  { id: 'planner', label: 'Diet planner', title: 'Personalized diet planner', icon: Utensils },
  { id: 'diary', label: 'Food diary', title: 'Daily food diary', icon: BookOpen },
  { id: 'profile', label: 'Profile', title: 'Profile and settings', icon: UserIcon },
];

export default function App() {
  const [surface, setSurface] = useState<Surface>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso());
  const [refreshKey, setRefreshKey] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  function handleAuthenticated(nextUser: User, nextProfile: UserProfile) {
    setUser(nextUser);
    setProfile(nextProfile);
    if (!nextProfile.onboardingCompleted) {
      setSurface('onboarding');
    } else {
      setRoute('dashboard');
      setSurface('app');
    }
  }

  async function handleStartDemo() {
    setDemoLoading(true);
    setDemoError(null);
    try {
      const res = await api.startDemo();
      setAuthToken(res.token);
      handleAuthenticated(res.user, res.profile);
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Unable to start sample workspace.');
    } finally {
      setDemoLoading(false);
    }
  }

  async function handleSignOut() {
    try {
      await api.logout();
    } catch {
      // Ignore network errors during logout cleanup
    }
    setAuthToken(null);
    setUser(null);
    setProfile(null);
    setMobileMenuOpen(false);
    setSurface('landing');
  }

  function bumpRefresh() {
    setRefreshKey((k) => k + 1);
  }

  if (surface === 'landing') {
    return (
      <LandingPage
        onOpenAuth={(mode) => {
          setAuthMode(mode);
          setSurface('auth');
        }}
        onStartDemo={handleStartDemo}
        demoLoading={demoLoading}
        demoError={demoError}
      />
    );
  }

  if (surface === 'auth') {
    return (
      <AuthPage
        initialMode={authMode}
        onBack={() => setSurface('landing')}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (surface === 'onboarding' && user && profile) {
    return (
      <OnboardingPage
        user={user}
        profile={profile}
        onCompleted={(updatedUser, updatedProfile) => {
          setUser(updatedUser);
          setProfile(updatedProfile);
          setRoute('dashboard');
          setSurface('app');
        }}
      />
    );
  }

  if (!user || !profile) {
    return (
      <LandingPage
        onOpenAuth={(mode) => {
          setAuthMode(mode);
          setSurface('auth');
        }}
        onStartDemo={handleStartDemo}
        demoLoading={demoLoading}
        demoError={demoError}
      />
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === route) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#F6F9F6] text-[#111915] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-[#DCE6DC] bg-white">
        <div className="flex h-16 items-center border-b border-[#EEF3EE] px-6">
          <button
            type="button"
            onClick={() => setRoute('dashboard')}
            className="font-display text-xl font-bold tracking-tight text-[#143624] cursor-pointer"
          >
            NutriAI
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-4" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#E7F6EC] text-[#14532D]'
                    : 'text-[#4B5D53] hover:bg-[#F6F9F6] hover:text-[#111915]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#EEF3EE] p-4">
          <div className="truncate text-sm font-semibold text-[#111915]">{user.fullName}</div>
          <div className="truncate text-xs text-[#66786E] mt-0.5">
            {user.isDemo ? 'Sample workspace' : user.email}
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-[#DCE6DC] px-3 py-2 text-xs font-medium text-[#4B5D53] hover:bg-[#F6F9F6] hover:text-[#111915] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-64 flex-col bg-white border-r border-[#DCE6DC]">
            <div className="flex h-16 items-center justify-between border-b border-[#EEF3EE] px-5">
              <span className="font-display text-lg font-bold text-[#143624]">NutriAI</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#4B5D53] hover:bg-[#EEF3EE]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setRoute(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active ? 'bg-[#E7F6EC] text-[#14532D]' : 'text-[#4B5D53] hover:bg-[#F6F9F6]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-[#EEF3EE] p-4">
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#DCE6DC] px-3 py-2 text-xs font-medium text-[#4B5D53]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#DCE6DC] bg-white/95 px-4 backdrop-blur-sm sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE6DC] text-[#143624] lg:hidden shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-bold tracking-tight text-[#111915]">
                {currentNav.title}
              </h1>
              {user.isDemo && (
                <p className="hidden sm:block text-xs text-[#66786E] truncate">
                  Sample workspace · demonstration logs
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label className="hidden sm:flex items-center gap-2 rounded-lg border border-[#C5D4C5] bg-white px-2.5 py-1.5 text-xs text-[#4B5D53]">
              <Calendar className="h-3.5 w-3.5 text-[#15803D]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                aria-label="Select diary date"
                className="bg-transparent font-mono text-xs text-[#111915] focus:outline-none tabular-nums"
              />
            </label>
            {route !== 'scanner' && (
              <button
                type="button"
                onClick={() => setRoute('scanner')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Camera className="h-3.5 w-3.5" />
                Scan food
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {route === 'dashboard' && (
            <DashboardView
              selectedDate={selectedDate}
              onNavigate={setRoute}
              refreshKey={refreshKey}
              onMutated={bumpRefresh}
            />
          )}
          {route === 'scanner' && (
            <FoodScannerView selectedDate={selectedDate} onMealLogged={bumpRefresh} />
          )}
          {route === 'analysis' && (
            <AnalysisView selectedDate={selectedDate} refreshKey={refreshKey} />
          )}
          {route === 'planner' && (
            <DietPlannerView
              profile={profile}
              selectedDate={selectedDate}
              onMealLogged={bumpRefresh}
            />
          )}
          {route === 'diary' && (
            <FoodDiaryView
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              refreshKey={refreshKey}
              onMutated={bumpRefresh}
            />
          )}
          {route === 'profile' && (
            <ProfileView
              user={user}
              profile={profile}
              onUpdated={(u, p) => {
                setUser(u);
                setProfile(p);
                bumpRefresh();
              }}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>
    </div>
  );
}
