import { useState } from 'react';
import { ArrowRight, Fingerprint, Menu, ShieldCheck, UserCheck, X } from 'lucide-react';
import { FitBaseLogo } from './Brand';
import type { PortalTarget, UserProfile } from '../types';

interface NavbarProps {
  currentUser: UserProfile | null;
  onOpenPortal: (targetPortal?: PortalTarget) => void;
  onJoinNow: () => void;
  onNavigateSection: (sectionId: string) => void;
}

export function Navbar({ currentUser, onOpenPortal, onJoinNow, onNavigateSection }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { id: 'technology', label: 'Smart Tech' },
    { id: 'facility', label: 'Facility' },
    { id: 'schedule', label: 'Schedule' },
    { id: 'memberships', label: 'Memberships' },
    { id: 'coaching', label: 'Coaching' },
  ];

  const handleLinkClick = (id: string) => {
    setMobileMenuOpen(false);
    onNavigateSection(id);
  };

  const handlePortalClick = (target: PortalTarget) => {
    setMobileMenuOpen(false);
    onOpenPortal(target);
  };

  const handleJoinClick = () => {
    setMobileMenuOpen(false);
    onJoinNow();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#060609]/88 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zone 1: Clean Brand Mark + Single-line Wordmark matching shield logo */}
        <button
          type="button"
          onClick={() => onNavigateSection('top')}
          aria-label="FitBase Fitness Center Home"
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
        >
          <FitBaseLogo size="sm" glow />
          <span className="font-display text-2xl font-bold tracking-wider leading-none">
            <span className="text-yellow-400">FIT</span>
            <span className="text-[#E11D2E]">BASE</span>
          </span>
        </button>

        {/* Zone 2: Clean Single-line Typography Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-zinc-300"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleLinkClick(item.id)}
              className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-yellow-400 hover:underline underline-offset-8 decoration-[#E11D2E] decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 rounded"
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Drawer Toggle */}
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={handleJoinClick}
            className="join-cta-btn min-h-[40px] px-4 py-2 text-xs sm:px-5 sm:text-sm"
          >
            <span>{currentUser ? 'Open Portal' : 'Join Now'}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.14] bg-white/[0.04] text-zinc-200 hover:border-yellow-400/50 hover:text-white lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-white/[0.08] bg-[#0B0C12] px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-1.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLinkClick(item.id)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-zinc-200 hover:bg-white/[0.06] hover:text-yellow-400"
              >
                {item.label}
              </button>
            ))}
            <div className="mt-2 grid grid-cols-1 gap-2 border-t border-white/[0.08] pt-3 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => handlePortalClick('member')}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#E11D2E] px-3 text-xs font-semibold text-white hover:bg-red-500"
              >
                <UserCheck className="h-4 w-4 shrink-0" />
                <span>Member Portal</span>
              </button>
              <button
                type="button"
                onClick={() => handlePortalClick('reception')}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-yellow-400/40 bg-yellow-400/10 px-3 text-xs font-semibold text-yellow-300 hover:bg-yellow-400/20"
              >
                <Fingerprint className="h-4 w-4 shrink-0" />
                <span>Reception Portal</span>
              </button>
              <button
                type="button"
                onClick={() => handlePortalClick('admin')}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/[0.16] bg-white/[0.06] px-3 text-xs font-semibold text-zinc-100 hover:border-white/[0.32]"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Admin Portal</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
