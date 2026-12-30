import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CalendarCheck,
  Fingerprint,
  KeyRound,
  LogOut,
  Menu,
  Users,
  X,
} from 'lucide-react';
import { BrandRoleCredits, FitBaseLogo } from './Brand';
import { ReceptionWorkspace, type ReceptionSubView } from './ReceptionWorkspace';
import { WindowControls } from './WindowControls';
import type { UserProfile } from '../types';

interface ReceptionPortalProps {
  currentUser: UserProfile;
  isMaximized?: boolean;
  onMinimize?: () => void;
  onToggleMaximize?: () => void;
  onBackToSite: () => void;
  onSignOut: () => void;
}

export function ReceptionPortal({
  currentUser,
  isMaximized = false,
  onMinimize,
  onToggleMaximize,
  onBackToSite,
  onSignOut,
}: ReceptionPortalProps) {
  const [activeView, setActiveView] = useState<ReceptionSubView>('checkin');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems: Array<{ id: ReceptionSubView; label: string; shortLabel: string; icon: typeof Fingerprint }> = [
    { id: 'checkin', label: 'Biometric Check-In', shortLabel: 'Check-In', icon: Fingerprint },
    { id: 'dues', label: 'Pending Dues & Alerts', shortLabel: 'Dues', icon: AlertTriangle },
    { id: 'profiles', label: 'Member Profiles', shortLabel: 'Profiles', icon: Users },
    { id: 'resets', label: 'Password Resets', shortLabel: 'Resets', icon: KeyRound },
    { id: 'attendance', label: 'Attendance Ledger', shortLabel: 'Ledger', icon: CalendarCheck },
    { id: 'notifications', label: 'Renewals & WhatsApp', shortLabel: 'WhatsApp', icon: Bell },
  ];

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#07070A] text-zinc-100 lg:flex">
      {/* Sticky Mobile Header with Menu + Window Controls */}
      <div className="sticky top-0 z-30 border-b border-white/[0.1] bg-[#0B0B10]/95 backdrop-blur-xl lg:hidden">
        <div className="flex items-center justify-between gap-2 px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen((s) => !s)}
              aria-label="Toggle reception navigation"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.14] bg-zinc-900/90 text-zinc-200 hover:border-amber-400/50"
            >
              {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <FitBaseLogo size="sm" className="!h-9 !w-9" />
            <div className="min-w-0">
              <span className="block truncate font-display text-lg font-bold tracking-wide text-white leading-none">
                FIT<span className="text-red-500">BASE</span>
              </span>
              <span className="block truncate text-[10px] font-semibold text-amber-400">
                Reception Desk
              </span>
            </div>
          </div>

          <WindowControls
            compact
            label="Reception Portal"
            isMaximized={isMaximized}
            onMinimize={onMinimize}
            onMaximize={onToggleMaximize}
            onClose={onBackToSite}
          />
        </div>

        {/* Mobile Quick Tab Switcher */}
        <div className="border-t border-white/[0.06] px-3 py-2">
          <div className="filter-bar !p-1" role="tablist" aria-label="Reception quick navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveView(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`filter-btn !min-h-[36px] !px-3 !py-1.5 !text-[11px] ${
                    active ? 'filter-btn-active-red' : ''
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Left Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'block' : 'hidden'
        } ${
          isMaximized ? 'lg:hidden' : 'lg:block'
        } w-full shrink-0 border-b border-white/[0.08] bg-[#0D0D10] lg:w-64 lg:border-b-0 lg:border-r`}
      >
        <div className="flex h-full flex-col justify-between p-4 sm:p-5">
          <div>
            <div className="hidden lg:flex items-center gap-3 pb-6 border-b border-white/[0.08]">
              <FitBaseLogo size="sm" />
              <div className="min-w-0">
                <p className="font-display text-xl font-bold tracking-wide text-white leading-none truncate">
                  FIT<span className="text-red-500">BASE</span>
                </p>
                <BrandRoleCredits className="mt-1" />
                <p className="mt-1 text-xs text-yellow-400">Reception Desk</p>
              </div>
            </div>

            <div className="mt-2 rounded-xl border border-white/[0.08] bg-[#121216] p-3.5 lg:mt-5">
              <p className="text-sm font-semibold text-white truncate">{currentUser.name}</p>
              <p className="mt-0.5 text-xs text-zinc-400">Front Desk Operations</p>
              <p className="mt-1 font-mono text-[11px] text-zinc-500">{currentUser.memberCode}</p>
            </div>

            <nav aria-label="Reception sections" className="mt-5 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-red-600 text-white'
                        : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-6 space-y-2 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              onClick={onBackToSite}
              className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 hover:bg-zinc-900 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Public Site</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 hover:bg-zinc-900 hover:text-red-400"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 overflow-x-hidden px-3.5 py-5 sm:px-6 lg:px-8 lg:py-8">
        <div className={`mx-auto ${isMaximized ? 'max-w-none' : 'max-w-6xl'}`}>
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-5">
            <div className="min-w-0">
              <p className="text-xs text-zinc-400">
                FitBase Front Desk <span aria-hidden="true">/</span>{' '}
                <span className="text-zinc-200">
                  {navItems.find((i) => i.id === activeView)?.label}
                </span>
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
                Reception &amp; Biometric Operations
              </h1>
            </div>

            <div className="hidden items-center gap-2 lg:flex">
              <WindowControls
                label="Reception Portal"
                showLabels
                isMaximized={isMaximized}
                onMinimize={onMinimize}
                onMaximize={onToggleMaximize}
                onClose={onBackToSite}
              />
            </div>
          </div>

          <ReceptionWorkspace activeView={activeView} onChangeView={setActiveView} />
        </div>
      </main>
    </div>
  );
}
