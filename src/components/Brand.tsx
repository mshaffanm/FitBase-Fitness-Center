import { useState } from 'react';
import { CheckCircle2, Clock, AlertTriangle, XCircle } from 'lucide-react';
import { BRAND_LOGO_SRC } from '../media';
import type { FeeStatus, PaymentApprovalStatus } from '../types';

export function SafeGymImage({
  src,
  alt,
  className = '',
  style,
  fallbackLabel = 'FitBase Facility',
  fallbackSublabel = 'Green Avenue · Faisalabad',
}: {
  src: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  fallbackLabel?: string;
  fallbackSublabel?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_30%_20%,rgba(225,29,46,0.24),transparent_55%),radial-gradient(circle_at_80%_78%,rgba(234,179,8,0.14),transparent_50%),linear-gradient(155deg,#12080a_0%,#07070A_100%)] p-6 text-center ${className}`}
      >
        <div
          aria-hidden="true"
          className="luxury-grid pointer-events-none absolute inset-0 opacity-60"
        />
        <div className="relative z-10 flex flex-col items-center">
          <div className="logo-halo h-16 w-16 overflow-hidden rounded-2xl border border-white/[0.15] bg-[#0D0203] sm:h-20 sm:w-20">
            <img
              src={BRAND_LOGO_SRC}
              alt="FitBase Fitness Center Logo"
              referrerPolicy="no-referrer"
              className="h-full w-full scale-[1.06] object-cover object-center"
            />
          </div>
          <p className="mt-3.5 font-display text-lg font-bold tracking-wider text-white uppercase sm:text-xl">
            {fallbackLabel}
          </p>
          <p className="mt-0.5 text-[11px] font-medium tracking-wider text-yellow-400/85 uppercase">
            {fallbackSublabel}
          </p>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      style={style}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function FitBaseLogo({
  size = 'sm',
  glow = false,
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg';
  glow?: boolean;
  className?: string;
}) {
  const dimensions =
    size === 'lg'
      ? 'h-24 w-24 rounded-2xl'
      : size === 'md'
        ? 'h-14 w-14 rounded-xl'
        : 'h-10 w-10 rounded-lg';

  return (
    <div
      className={`relative shrink-0 overflow-hidden border border-white/[0.16] bg-[#0D0203] transition-transform duration-300 ${
        glow ? 'logo-halo' : 'shadow-md shadow-black/50'
      } ${dimensions} ${className}`}
    >
      <img
        src={BRAND_LOGO_SRC}
        alt="FitBase Fitness Center Emblem"
        referrerPolicy="no-referrer"
        className="h-full w-full scale-[1.06] object-cover object-center"
      />
    </div>
  );
}

export function BuiltByLink({
  className = '',
}: {
  className?: string;
  variant?: 'compact' | 'footer';
}) {
  return (
    <a
      href="https://muhammadshaffanmasud.com"
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-block w-fit text-[11px] font-medium tracking-wide text-zinc-400 underline decoration-zinc-700/80 underline-offset-2 transition-colors hover:text-red-400 hover:decoration-red-500 ${className}`}
    >
      Built by AI Specialist SHAFFAN
    </a>
  );
}

export function BrandRoleCredits({
  className = '',
  variant = 'stacked',
}: {
  className?: string;
  variant?: 'stacked' | 'inline' | 'footer';
}) {
  if (variant === 'inline') {
    return (
      <div className={`flex flex-wrap items-center gap-1.5 text-[10px] leading-tight text-zinc-400 ${className}`}>
        <a
          href="https://muhammadshaffanmasud.com"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-zinc-300 underline decoration-zinc-700/80 underline-offset-2 transition-colors hover:text-red-400 hover:decoration-red-500"
        >
          Built by AI Specialist SHAFFAN
        </a>
        <span aria-hidden="true" className="text-zinc-600">
          ·
        </span>
        <span>
          Owner: <strong className="font-semibold text-yellow-400">TAMHEED</strong>
        </span>
      </div>
    );
  }

  return (
    <div className={`space-y-0.5 text-[11px] leading-snug ${className}`}>
      <BuiltByLink variant={variant === 'footer' ? 'footer' : 'compact'} />
      <p className="text-zinc-300">
        Gym Owner: <span className="font-semibold text-yellow-400">TAMHEED</span>
      </p>
    </div>
  );
}

export function FeeStatusText({ status }: { status: FeeStatus }) {
  if (status === 'Paid') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>Paid</span>
      </span>
    );
  }
  if (status === 'Pending Verification') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        <span>Pending Verification</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
      <span>Overdue</span>
    </span>
  );
}

export function PaymentStatusText({ status }: { status: PaymentApprovalStatus }) {
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>Approved</span>
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400">
        <XCircle className="h-3.5 w-3.5 shrink-0" />
        <span>Rejected</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span>Pending Review</span>
    </span>
  );
}

export function formatPkr(amount: number): string {
  return `PKR ${amount.toLocaleString('en-PK')}`;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
