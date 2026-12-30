import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Fingerprint,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { api, setAuthToken } from '../api';
import { signInWithGoogleOAuth } from '../lib/supabase';
import { BrandRoleCredits, FitBaseLogo } from './Brand';
import { MinimizedDock, WindowControls } from './WindowControls';
import type { MembershipTier, PortalTarget, UserProfile } from '../types';

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

interface AuthModalProps {
  initialMode?: 'login' | 'register';
  initialPortal?: PortalTarget;
  initialError?: string;
  preselectedTier?: MembershipTier;
  onClose: () => void;
  onAuthenticated: (user: UserProfile) => void;
}

const PORTAL_META: Record<
  PortalTarget,
  {
    label: string;
    shortLabel: string;
    subtitle: string;
    accentClass: string;
    placeholderEmail: string;
  }
> = {
  member: {
    label: 'Member Portal',
    shortLabel: 'Member',
    subtitle: 'Personal workouts, attendance logs, class bookings & JazzCash/EasyPaisa slips',
    accentClass: 'bg-red-600 text-white',
    placeholderEmail: 'you@example.com',
  },
  reception: {
    label: 'Reception Portal',
    shortLabel: 'Reception',
    subtitle: 'Biometric scanner desk, pending dues clearance & member password resets',
    accentClass: 'bg-amber-500 text-zinc-950',
    placeholderEmail: 'staff@fitbasegym.pk',
  },
  admin: {
    label: 'Admin Portal',
    shortLabel: 'Admin',
    subtitle: 'Owner console (TAMHEED) · Fee approvals, trainer management & member feedback',
    accentClass: 'bg-zinc-100 text-zinc-950',
    placeholderEmail: 'owner@fitbasegym.pk',
  },
};

export function AuthModal({
  initialMode = 'login',
  initialPortal = 'member',
  initialError = '',
  preselectedTier = 'Official Package',
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [selectedPortal, setSelectedPortal] = useState<PortalTarget>(initialPortal);
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(
    initialPortal === 'member' ? initialMode : 'login'
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regTier, setRegTier] = useState<MembershipTier>(preselectedTier);

  // Member Forgot Password -> Reception Reset Request
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetPhone, setResetPhone] = useState('');
  const [resetNote, setResetNote] = useState('');
  const [resetSuccess, setResetSuccess] = useState<{
    id: string;
    memberCode: string;
    memberName: string;
    message: string;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState(initialError);
  const [winState, setWinState] = useState<'normal' | 'minimized' | 'maximized'>('normal');

  useEffect(() => {
    setSelectedPortal(initialPortal);
    setMode(initialPortal === 'member' ? initialMode : 'login');
    setError(initialError || '');
    setResetSuccess(null);
  }, [initialPortal, initialMode, initialError]);

  const handleSelectPortal = (portal: PortalTarget) => {
    setSelectedPortal(portal);
    if (portal !== 'member') {
      setMode('login');
    }
    setError('');
    setResetSuccess(null);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(email, password);
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      setError(msg);
      if (msg.toLowerCase().includes('membership expired')) {
        setAuthToken(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.register({
        name: regName,
        email,
        phone: regPhone,
        password,
        membershipTier: regTier,
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.requestPasswordReset({
        identifier: resetIdentifier,
        phone: resetPhone,
        note: resetNote,
      });
      setResetSuccess({
        id: res.request.id,
        memberCode: res.request.memberCode,
        memberName: res.request.memberName,
        message: res.message,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit reset request.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await signInWithGoogleOAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start Google Sign-In.');
      setGoogleLoading(false);
    }
  };

  const meta = PORTAL_META[selectedPortal];

  if (winState === 'minimized') {
    return (
      <MinimizedDock
        title={`FitBase · ${meta.label}`}
        subtitle="Tap to continue signing in"
        accentClass={
          selectedPortal === 'reception'
            ? 'bg-amber-400'
            : selectedPortal === 'admin'
              ? 'bg-zinc-200'
              : 'bg-[#E11D2E]'
        }
        onRestore={() => setWinState('normal')}
        onMaximize={() => setWinState('maximized')}
        onClose={onClose}
      />
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="FitBase Portal Authentication"
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/85 backdrop-blur-md ${
        winState === 'maximized' ? 'p-0' : 'p-2 sm:p-4'
      }`}
    >
      <div
        className={`relative my-auto overflow-y-auto border border-white/[0.12] bg-[#0D0D12] shadow-2xl shadow-black/80 ${
          winState === 'maximized'
            ? 'min-h-[100dvh] w-full rounded-none p-5 sm:p-8'
            : 'w-full max-w-lg rounded-2xl p-4 sm:p-7'
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full bg-[#E11D2E]/10 blur-3xl"
        />
        <div className="relative mx-auto max-w-lg">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <FitBaseLogo size="sm" />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold tracking-wide text-white leading-tight sm:text-2xl">
                FIT<span className="text-red-500">BASE</span> · {meta.label.toUpperCase()}
              </h2>
              <BrandRoleCredits className="mt-1" />
              <p className="mt-1 text-xs text-zinc-400">{meta.subtitle}</p>
            </div>
          </div>
          <WindowControls
            compact
            label="Sign In"
            isMaximized={winState === 'maximized'}
            onMinimize={() => setWinState('minimized')}
            onMaximize={() => setWinState((s) => (s === 'maximized' ? 'normal' : 'maximized'))}
            onClose={onClose}
          />
        </div>

        {/* Direct 3-Portal Selector */}
        <div className="mt-5 grid grid-cols-3 gap-1.5 rounded-xl border border-white/[0.14] bg-zinc-950 p-1.5">
          <button
            type="button"
            onClick={() => handleSelectPortal('member')}
            className={`flex min-h-[42px] items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-2 sm:text-xs ${
              selectedPortal === 'member'
                ? 'bg-red-600 text-white shadow-md shadow-red-950/50'
                : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              Member<span className="hidden sm:inline"> Portal</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectPortal('reception')}
            className={`flex min-h-[42px] items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-2 sm:text-xs ${
              selectedPortal === 'reception'
                ? 'bg-amber-500 text-zinc-950 shadow-md shadow-amber-950/40'
                : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
            }`}
          >
            <Fingerprint className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              Reception<span className="hidden sm:inline"> Portal</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectPortal('admin')}
            className={`flex min-h-[42px] items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-2 sm:text-xs ${
              selectedPortal === 'admin'
                ? 'bg-zinc-100 text-zinc-950 shadow-md'
                : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              Admin<span className="hidden sm:inline"> Portal</span>
            </span>
          </button>
        </div>

        {/* Member Sub-Mode Switcher */}
        {selectedPortal === 'member' && mode !== 'forgot' && (
          <>
            <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-[#07070A] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition-all ${
                  mode === 'login' ? 'bg-white/[0.1] text-white shadow-sm' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Member Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition-all ${
                  mode === 'register' ? 'bg-white/[0.1] text-white shadow-sm' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>New Member</span>
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <button
                type="button"
                disabled={googleLoading || loading}
                onClick={handleGoogleSignIn}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-white/[0.12] bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 shadow-sm transition-all hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D2E] disabled:opacity-60"
              >
                <GoogleMark />
                <span>{googleLoading ? 'Redirecting to Google...' : 'Continue with Google'}</span>
              </button>

              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-white/[0.08]" />
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  or continue with email
                </span>
                <div className="h-px flex-1 bg-white/[0.08]" />
              </div>
            </div>
          </>
        )}

        {/* MEMBER FORGOT PASSWORD FLOW */}
        {selectedPortal === 'member' && mode === 'forgot' ? (
          <div className="mt-5 space-y-4">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setResetSuccess(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Member Sign In</span>
            </button>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5">
              <div className="flex items-start gap-2.5">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <p className="text-xs font-semibold text-white">
                    Request Password Reset via Reception Desk
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-300">
                    Submit your account details below. Your reset request appears immediately inside
                    the FitBase Reception Portal so front-desk staff can issue a temporary password
                    in person or via WhatsApp.
                  </p>
                </div>
              </div>
            </div>

            {resetSuccess ? (
              <div className="space-y-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Reset Request Sent to Reception Desk
                    </p>
                    <p className="mt-1 text-xs text-zinc-200">{resetSuccess.message}</p>
                    <p className="mt-2 font-mono text-[11px] text-emerald-300">
                      Ticket: {resetSuccess.id} · {resetSuccess.memberName} (
                      {resetSuccess.memberCode})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setResetSuccess(null);
                    setError('');
                  }}
                  className="w-full rounded-lg bg-zinc-100 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-white"
                >
                  Return to Member Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotPasswordSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="reset-ident" className="block text-xs font-medium text-zinc-300">
                    Registered Email or Member Code
                  </label>
                  <input
                    id="reset-ident"
                    type="text"
                    required
                    value={resetIdentifier}
                    onChange={(e) => setResetIdentifier(e.target.value)}
                    placeholder="Email address or Member ID (e.g. FB-1001)"
                    className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="reset-phone" className="block text-xs font-medium text-zinc-300">
                    Phone Number (For Staff Verification)
                  </label>
                  <input
                    id="reset-phone"
                    type="tel"
                    required
                    value={resetPhone}
                    onChange={(e) => setResetPhone(e.target.value)}
                    placeholder="+92 3XX XXXXXXX"
                    className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="reset-note" className="block text-xs font-medium text-zinc-300">
                    Optional Note for Reception
                  </label>
                  <input
                    id="reset-note"
                    type="text"
                    value={resetNote}
                    onChange={(e) => setResetNote(e.target.value)}
                    placeholder="e.g., Need temporary password on WhatsApp"
                    className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-red-500 focus:outline-none"
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-xs font-medium text-red-300"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-amber-500 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-400 disabled:opacity-60"
                >
                  {loading ? 'Sending Request to Reception...' : 'Send Reset Request to Reception'}
                </button>
              </form>
            )}
          </div>
        ) : mode === 'login' ? (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-zinc-300">
                {selectedPortal === 'admin'
                  ? 'Admin Email Address'
                  : selectedPortal === 'reception'
                    ? 'Staff Desk Email'
                    : 'Member Email Address'}
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={meta.placeholderEmail}
                className="mt-1.5 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="auth-pass" className="block text-xs font-medium text-zinc-300">
                  Password
                </label>
                {selectedPortal === 'member' && (
                  <button
                    type="button"
                    onClick={() => {
                      setResetIdentifier(email);
                      setError('');
                      setResetSuccess(null);
                      setMode('forgot');
                    }}
                    className="text-xs font-medium text-amber-400 hover:text-amber-300 hover:underline underline-offset-4"
                  >
                    Forgot Password?
                  </button>
                )}
              </div>
              <input
                id="auth-pass"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-1.5 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-500 focus:outline-none"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-xs font-semibold text-red-300"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                <div>
                  <p>{error}</p>
                  {error === 'Membership Expired.' && (
                    <p className="mt-1 font-normal text-red-200/80">
                      Please renew your package at FitBase Reception (0312-8330203) to restore Member
                      Portal access.
                    </p>
                  )}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`w-full rounded-lg py-2.5 text-sm font-semibold transition-colors disabled:opacity-60 ${
                selectedPortal === 'reception'
                  ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                  : selectedPortal === 'admin'
                    ? 'bg-zinc-100 text-zinc-950 hover:bg-white'
                    : 'bg-red-600 text-white hover:bg-red-500'
              }`}
            >
              {loading ? 'Signing in...' : `Sign In to ${meta.label}`}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-medium text-zinc-300">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Full name"
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-email" className="block text-xs font-medium text-zinc-300">
                  Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-phone" className="block text-xs font-medium text-zinc-300">
                  Phone Number
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  required
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="+92 3XX XXXXXXX"
                  className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-tier" className="block text-xs font-medium text-zinc-300">
                Membership Plan
              </label>
              <select
                id="reg-tier"
                value={regTier}
                onChange={(e) => setRegTier(e.target.value as MembershipTier)}
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
              >
                <option value="Student Package">Student Package (Student ID) — PKR 6,000 / month</option>
                <option value="Official Package">Official Package — PKR 7,000 / month</option>
                <option value="3 Months Package">3 Months Package — PKR 16,000 total</option>
                <option value="6 Months Package">6 Months Package (Best Value) — PKR 30,000 total</option>
                <option value="12 Months Package">12 Months Package (Best Deal) — PKR 50,000 total</option>
              </select>
            </div>

            <div>
              <label htmlFor="reg-pass" className="block text-xs font-medium text-zinc-300">
                Create Password (min 6 characters)
              </label>
              <input
                id="reg-pass"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-xs font-medium text-red-300"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full rounded-xl bg-[#E11D2E] py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-950/30 transition-all hover:bg-red-500 disabled:opacity-60"
            >
              {loading ? 'Creating account...' : 'Register & Enter Member Portal'}
            </button>
          </form>
        )}
        </div>
      </div>
    </div>
  );
}
