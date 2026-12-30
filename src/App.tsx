import { useCallback, useEffect, useState } from 'react';
import { api, getAuthToken, setAuthToken, signOutSession } from './api';
import { getActiveBrowserSession, getBrowserSupabaseClient } from './lib/supabase';
import { Navbar } from './components/Navbar';
import { HomePage } from './components/HomePage';
import { AuthModal } from './components/AuthModal';
import { MemberPortal } from './components/MemberPortal';
import { AdminPortal } from './components/AdminPortal';
import { ReceptionPortal } from './components/ReceptionPortal';
import { FitBaseLogo } from './components/Brand';
import { FitBaseFloatingChatbot, useFitBaseChat } from './components/FitBaseChatbot';
import { MinimizedDock } from './components/WindowControls';
import type { GymClass, MembershipTier, PortalTarget, TrainerRecord, UserProfile } from './types';

function cleanOAuthUrlParams() {
  try {
    const url = new URL(window.location.href);
    const hasOAuthHash =
      url.hash.includes('access_token=') ||
      url.hash.includes('error=') ||
      url.hash.includes('refresh_token=');
    const hasOAuthQuery =
      url.searchParams.has('code') ||
      url.searchParams.has('error') ||
      url.searchParams.has('error_description');
    if (hasOAuthHash || hasOAuthQuery) {
      url.searchParams.delete('code');
      url.searchParams.delete('error');
      url.searchParams.delete('error_description');
      const cleanUrl = `${url.pathname}${url.search ? url.search : ''}`;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  } catch {
    // Non-fatal URL cleanup
  }
}

export default function App() {
  const [view, setView] = useState<'home' | 'portal'>('home');
  const [portalWinState, setPortalWinState] = useState<'normal' | 'minimized' | 'maximized'>(
    'normal'
  );
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authPortal, setAuthPortal] = useState<PortalTarget>('member');
  const [authError, setAuthError] = useState('');
  const [preselectedTier, setPreselectedTier] = useState<MembershipTier>('Official Package');

  const [classes, setClasses] = useState<GymClass[]>([]);
  const [trainers, setTrainers] = useState<TrainerRecord[]>([]);
  const [tiers, setTiers] = useState<Record<MembershipTier, number>>({
    'Student Package': 6000,
    'Official Package': 7000,
    '3 Months Package': 16000,
    '6 Months Package': 30000,
    '12 Months Package': 50000,
  });
  const [booting, setBooting] = useState(true);
  const [splashExiting, setSplashExiting] = useState(false);
  const fitBaseChat = useFitBaseChat();

  const loadPublicData = useCallback(async () => {
    try {
      const overview = await api.getPublicOverview();
      setClasses(Array.isArray(overview.classes) ? overview.classes : []);
      setTrainers(Array.isArray(overview.trainers) ? overview.trainers : []);
      if (overview.tiers) setTiers(overview.tiers);
    } catch {
      // Public overview retryable
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;

    async function syncSupabaseOAuth(accessToken: string, refreshToken?: string, openPortalOnSuccess = false) {
      try {
        const res = await api.syncOAuthSession(accessToken, refreshToken);
        if (!active) return;
        setAuthToken(res.token);
        setCurrentUser(res.user);
        setAuthError('');
        setAuthModalOpen(false);
        if (openPortalOnSuccess) {
          setView('portal');
        }
        cleanOAuthUrlParams();
      } catch (err) {
        if (!active) return;
        signOutSession();
        cleanOAuthUrlParams();
        const message = err instanceof Error ? err.message : 'Google Sign-In could not be completed.';
        setAuthPortal('member');
        setAuthMode('login');
        setAuthError(message);
        setAuthModalOpen(true);
      }
    }

    const bootStart = performance.now();
    let exitTimer: number | undefined;
    let hideTimer: number | undefined;

    async function init() {
      await loadPublicData();

      // Surface OAuth redirect errors if Google/Supabase returned ?error=... or #error=...
      const params = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const redirectError =
        params.get('error_description') ||
        hashParams.get('error_description') ||
        params.get('error') ||
        hashParams.get('error');

      if (redirectError && active) {
        cleanOAuthUrlParams();
        setAuthPortal('member');
        setAuthMode('login');
        setAuthError(decodeURIComponent(redirectError.replace(/\+/g, ' ')));
        setAuthModalOpen(true);
      }

      const urlHasOAuthCallback =
        window.location.search.includes('code=') ||
        window.location.hash.includes('access_token=');

      const storedToken = getAuthToken();
      if (storedToken && !urlHasOAuthCallback) {
        try {
          const { user } = await api.getMe();
          if (active) {
            setCurrentUser(user);
          }
        } catch {
          setAuthToken(null);
        }
      } else {
        const session = await getActiveBrowserSession();
        if (session?.access_token && active) {
          await syncSupabaseOAuth(
            session.access_token,
            session.refresh_token,
            urlHasOAuthCallback
          );
        } else if (urlHasOAuthCallback) {
          cleanOAuthUrlParams();
        }
      }

      const client = await getBrowserSupabaseClient();
      if (client && active) {
        const { data: sub } = client.auth.onAuthStateChange((event, session) => {
          if (event === 'SIGNED_IN' && session?.access_token) {
            const isOAuthCallback =
              window.location.search.includes('code=') ||
              window.location.hash.includes('access_token=');
            if (!getAuthToken() || isOAuthCallback) {
              void syncSupabaseOAuth(session.access_token, session.refresh_token, true);
            }
          }
        });
        unsubscribe = () => sub.subscription.unsubscribe();
      }

      if (active) {
        const elapsed = performance.now() - bootStart;
        const waitMs = urlHasOAuthCallback ? 0 : Math.max(0, 1250 - elapsed);
        exitTimer = window.setTimeout(() => {
          if (!active) return;
          setSplashExiting(true);
          hideTimer = window.setTimeout(() => {
            if (active) setBooting(false);
          }, 340);
        }, waitMs);
      }
    }

    void init();
    return () => {
      active = false;
      if (exitTimer) window.clearTimeout(exitTimer);
      if (hideTimer) window.clearTimeout(hideTimer);
      unsubscribe?.();
    };
  }, [loadPublicData]);

  const handleOpenAuth = (
    mode: 'login' | 'register' = 'login',
    tier?: MembershipTier,
    targetPortal: PortalTarget = 'member'
  ) => {
    setAuthPortal(targetPortal);
    setAuthMode(targetPortal === 'member' ? mode : 'login');
    setAuthError('');
    if (tier) setPreselectedTier(tier);
    setAuthModalOpen(true);
  };

  const handleOpenPortal = (targetPortal?: PortalTarget) => {
    if (currentUser && (!targetPortal || currentUser.role === targetPortal)) {
      setPortalWinState('normal');
      setView('portal');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      handleOpenAuth('login', undefined, targetPortal || 'member');
    }
  };

  const handleAuthenticated = (user: UserProfile) => {
    setCurrentUser(user);
    setAuthError('');
    setAuthModalOpen(false);
    setPortalWinState('normal');
    setView('portal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = () => {
    signOutSession();
    setCurrentUser(null);
    setAuthError('');
    setPortalWinState('normal');
    setView('home');
    loadPublicData();
  };

  const handleNavigateSection = (sectionId: string) => {
    if (view !== 'home') {
      setView('home');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  if (booting) {
    return (
      <div
        role="status"
        aria-label="Loading FitBase Fitness Center"
        className={`splash-atmosphere fixed inset-0 z-50 flex min-h-screen flex-col items-center justify-between overflow-hidden px-6 py-8 text-zinc-100 transition-opacity duration-300 ${
          splashExiting ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        {/* Subtle technical floor grid & vignette */}
        <div
          aria-hidden="true"
          className="luxury-grid pointer-events-none absolute inset-0 opacity-45"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,transparent_28%,rgba(5,5,8,0.88)_86%)]"
        />

        {/* Corner framing ticks (athletic HUD aesthetic) */}
        <span aria-hidden="true" className="pointer-events-none absolute left-5 top-5 h-7 w-7 border-l-2 border-t-2 border-yellow-400/70 sm:left-8 sm:top-8" />
        <span aria-hidden="true" className="pointer-events-none absolute right-5 top-5 h-7 w-7 border-r-2 border-t-2 border-[#E11D2E]/80 sm:right-8 sm:top-8" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-5 left-5 h-7 w-7 border-b-2 border-l-2 border-[#E11D2E]/80 sm:bottom-8 sm:left-8" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-5 right-5 h-7 w-7 border-b-2 border-r-2 border-yellow-400/70 sm:bottom-8 sm:right-8" />

        {/* Top location / motto header */}
        <div className="splash-rise-1 relative z-10 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.28em] text-zinc-400">
          <span className="h-px w-7 bg-gradient-to-r from-transparent to-[#E11D2E]" aria-hidden="true" />
          <span>Green Avenue · East Canal Road · Faisalabad</span>
          <span className="h-px w-7 bg-gradient-to-l from-transparent to-yellow-400" aria-hidden="true" />
        </div>

        {/* Centerpiece: glowing FitBase shield inside concentric athletic rings + bold gym title */}
        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="relative flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52">
            {/* Soft dual-tone aura */}
            <div
              aria-hidden="true"
              className="splash-aura pointer-events-none absolute inset-3 rounded-full bg-[conic-gradient(from_180deg,rgba(225,29,46,0.45),rgba(250,204,21,0.38),rgba(225,29,46,0.45))] blur-2xl"
            />
            {/* Outer segmented crimson/gold ring */}
            <div
              aria-hidden="true"
              className="splash-ring-outer pointer-events-none absolute inset-0 rounded-full border border-dashed border-yellow-400/35"
            >
              <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-yellow-400 shadow-[0_0_12px_rgba(250,204,21,0.9)]" />
              <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[#E11D2E] shadow-[0_0_12px_rgba(225,29,46,0.9)]" />
            </div>
            {/* Inner precision arc */}
            <div
              aria-hidden="true"
              className="splash-ring-inner pointer-events-none absolute inset-4 rounded-full border-2 border-transparent border-t-[#E11D2E] border-r-yellow-400/80 border-b-yellow-400/30"
            />
            {/* Real FitBase Emblem */}
            <div className="relative z-10 splash-rise-1">
              <FitBaseLogo size="lg" glow className="!h-28 !w-28 !rounded-3xl border-2 border-yellow-400/40 sm:!h-32 sm:!w-32" />
            </div>
          </div>

          <div className="splash-rise-2 mt-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.42em] text-yellow-400/90 sm:text-xs">
              Welcome To
            </p>
            <h1 className="mt-1 font-display text-6xl font-extrabold uppercase leading-[0.88] tracking-[0.06em] sm:text-8xl">
              <span className="text-[#FACC15] drop-shadow-[0_0_24px_rgba(250,204,21,0.3)]">FIT</span>
              <span className="text-[#E11D2E] drop-shadow-[0_0_24px_rgba(225,29,46,0.45)]">BASE</span>
            </h1>
            <p className="mt-1.5 font-display text-xl font-bold uppercase tracking-[0.34em] text-white sm:text-2xl">
              Fitness Center
            </p>
            <div className="mx-auto mt-3.5 h-[2px] w-44 logo-split-line rounded-full sm:w-64" />
            <p className="mt-3 text-xs font-semibold uppercase tracking-[0.26em] text-zinc-300 sm:text-sm">
              AC On. <span className="text-yellow-400">Excuses Off.</span>
            </p>
          </div>

          {/* Progress sweep bar */}
          <div className="splash-rise-3 mt-7 w-64 sm:w-80">
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-zinc-900/90 ring-1 ring-white/10">
              <div className="splash-progress-fill relative h-full w-full overflow-hidden rounded-full bg-gradient-to-r from-[#E11D2E] via-amber-500 to-[#FACC15]">
                <div className="splash-progress-sheen absolute inset-0 bg-gradient-to-r from-transparent via-white/55 to-transparent" />
              </div>
            </div>
            <p className="mt-2.5 text-[10px] font-medium uppercase tracking-[0.24em] text-zinc-500">
              Initializing Training Floor &amp; Smart Gate
            </p>
          </div>
        </div>

        {/* Bottom Spotlight: Gym Owner & Developer Credits */}
        <div className="splash-rise-3 relative z-10 flex w-full max-w-2xl flex-col items-center justify-center gap-3 border-t border-white/[0.08] pt-4 text-center sm:flex-row sm:gap-8">
          <div className="flex flex-col items-center sm:items-end">
            <span className="text-[9px] font-semibold uppercase tracking-[0.28em] text-zinc-500">
              Gym Owner
            </span>
            <span className="font-display text-lg font-bold uppercase tracking-[0.16em] text-yellow-400 sm:text-xl">
              TAMHEED
            </span>
          </div>

          <span
            aria-hidden="true"
            className="hidden h-7 w-px bg-gradient-to-b from-transparent via-white/25 to-transparent sm:block"
          />

          <a
            href="https://muhammadshaffanmasud.com"
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col items-center transition-opacity hover:opacity-95 sm:items-start"
          >
            <span className="text-[9px] font-semibold uppercase tracking-[0.28em] text-zinc-500">
              Designed &amp; Engineered By
            </span>
            <span className="font-display text-lg font-bold uppercase tracking-[0.12em] text-white transition-colors group-hover:text-red-400 sm:text-xl">
              AI Specialist <span className="text-[#E11D2E] group-hover:text-yellow-400">SHAFFAN</span>
            </span>
          </a>
        </div>
      </div>
    );
  }

  const portalLabel =
    currentUser?.role === 'admin'
      ? 'Admin Portal'
      : currentUser?.role === 'reception'
        ? 'Reception Portal'
        : 'Member Portal';

  if (view === 'portal' && currentUser && portalWinState !== 'minimized') {
    if (currentUser.role === 'admin') {
      return (
        <AdminPortal
          currentUser={currentUser}
          isMaximized={portalWinState === 'maximized'}
          onMinimize={() => setPortalWinState('minimized')}
          onToggleMaximize={() =>
            setPortalWinState((s) => (s === 'maximized' ? 'normal' : 'maximized'))
          }
          onBackToSite={() => {
            setPortalWinState('normal');
            setView('home');
            loadPublicData();
          }}
          onSignOut={handleSignOut}
        />
      );
    }

    if (currentUser.role === 'reception') {
      return (
        <ReceptionPortal
          currentUser={currentUser}
          isMaximized={portalWinState === 'maximized'}
          onMinimize={() => setPortalWinState('minimized')}
          onToggleMaximize={() =>
            setPortalWinState((s) => (s === 'maximized' ? 'normal' : 'maximized'))
          }
          onBackToSite={() => {
            setPortalWinState('normal');
            setView('home');
            loadPublicData();
          }}
          onSignOut={handleSignOut}
        />
      );
    }

    return (
      <MemberPortal
        currentUser={currentUser}
        isMaximized={portalWinState === 'maximized'}
        onMinimize={() => setPortalWinState('minimized')}
        onToggleMaximize={() =>
          setPortalWinState((s) => (s === 'maximized' ? 'normal' : 'maximized'))
        }
        onUserUpdated={setCurrentUser}
        onBackToSite={() => {
          setPortalWinState('normal');
          setView('home');
          loadPublicData();
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#07070A] text-zinc-100">
      <Navbar
        currentUser={currentUser}
        onOpenPortal={handleOpenPortal}
        onJoinNow={() =>
          currentUser
            ? handleOpenPortal()
            : handleOpenAuth('register', preselectedTier, 'member')
        }
        onNavigateSection={handleNavigateSection}
      />

      <HomePage
        classes={classes}
        trainers={trainers}
        tiers={tiers}
        currentUser={currentUser}
        chat={fitBaseChat}
        onOpenAuth={handleOpenAuth}
        onOpenPortal={handleOpenPortal}
        onClassBookingUpdated={setClasses}
      />

      {!authModalOpen && <FitBaseFloatingChatbot chat={fitBaseChat} />}

      {view === 'portal' && currentUser && portalWinState === 'minimized' && (
        <MinimizedDock
          title={`${portalLabel} · ${currentUser.name}`}
          subtitle="Minimized — tap to reopen workspace"
          accentClass={
            currentUser.role === 'reception'
              ? 'bg-amber-400'
              : currentUser.role === 'admin'
                ? 'bg-zinc-200'
                : 'bg-[#E11D2E]'
          }
          onRestore={() => setPortalWinState('normal')}
          onMaximize={() => setPortalWinState('maximized')}
          onClose={() => {
            setPortalWinState('normal');
            setView('home');
            loadPublicData();
          }}
        />
      )}

      {authModalOpen && (
        <AuthModal
          initialMode={authMode}
          initialPortal={authPortal}
          initialError={authError}
          preselectedTier={preselectedTier}
          onClose={() => {
            setAuthError('');
            setAuthModalOpen(false);
          }}
          onAuthenticated={handleAuthenticated}
        />
      )}
    </div>
  );
}