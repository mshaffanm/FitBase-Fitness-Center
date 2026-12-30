import { Maximize2, Minimize2, Minus, RotateCcw, X } from 'lucide-react';

export interface WindowControlsProps {
  onMinimize?: () => void;
  onMaximize?: () => void;
  onClose?: () => void;
  isMaximized?: boolean;
  isMinimized?: boolean;
  /** Optional label prefix for screen readers, e.g. "AI Chat" or "Admin Portal" */
  label?: string;
  /** Show concise text labels on wider screens while keeping clear icons on mobile */
  showLabels?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * High-visibility Maximize, Minimize, and Close window controls designed for
 * crisp mobile touch usability across FitBase portals, AI chat, and modals.
 */
export function WindowControls({
  onMinimize,
  onMaximize,
  onClose,
  isMaximized = false,
  isMinimized = false,
  label = 'panel',
  showLabels = false,
  compact = false,
  className = '',
}: WindowControlsProps) {
  const btnSize = compact
    ? 'h-9 min-w-[36px] px-2 text-[11px]'
    : 'h-9 min-w-[36px] px-2.5 sm:h-9 sm:min-w-[36px] text-[11px]';

  return (
    <div
      className={`inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/[0.14] bg-[#0A0A0F]/95 p-1 shadow-md shadow-black/40 ${className}`}
      role="group"
      aria-label={`${label} window controls`}
    >
      {onMinimize && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onMinimize();
          }}
          title={isMinimized ? `Restore ${label}` : `Minimize ${label}`}
          aria-label={isMinimized ? `Restore ${label}` : `Minimize ${label}`}
          className={`inline-flex ${btnSize} items-center justify-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/12 font-semibold text-amber-300 transition-all hover:border-amber-400/70 hover:bg-amber-500/25 hover:text-amber-100 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
        >
          {isMinimized ? (
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Minus className="h-3.5 w-3.5 shrink-0" />
          )}
          {showLabels && <span className="hidden sm:inline">{isMinimized ? 'Restore' : 'Min'}</span>}
        </button>
      )}

      {onMaximize && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onMaximize();
          }}
          title={isMaximized ? `Restore ${label} size` : `Maximize ${label}`}
          aria-label={isMaximized ? `Restore ${label} size` : `Maximize ${label}`}
          className={`inline-flex ${btnSize} items-center justify-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/12 font-semibold text-sky-200 transition-all hover:border-sky-300/70 hover:bg-sky-500/25 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400`}
        >
          {isMaximized ? (
            <Minimize2 className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5 shrink-0" />
          )}
          {showLabels && <span className="hidden sm:inline">{isMaximized ? 'Normal' : 'Max'}</span>}
        </button>
      )}

      {onClose && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          title={`Close ${label}`}
          aria-label={`Close ${label}`}
          className={`inline-flex ${btnSize} items-center justify-center gap-1 rounded-lg border border-red-500/40 bg-red-600/20 font-semibold text-red-200 transition-all hover:border-red-400 hover:bg-[#E11D2E] hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400`}
        >
          <X className="h-3.5 w-3.5 shrink-0" />
          {showLabels && <span className="hidden sm:inline">Close</span>}
        </button>
      )}
    </div>
  );
}

/**
 * Compact docked bar shown when a modal, AI chat, lightbox, or portal is minimized.
 */
export function MinimizedDock({
  title,
  subtitle,
  accentClass = 'bg-[#E11D2E]',
  onRestore,
  onMaximize,
  onClose,
}: {
  title: string;
  subtitle?: string;
  accentClass?: string;
  onRestore: () => void;
  onMaximize?: () => void;
  onClose?: () => void;
}) {
  return (
    <div
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-white/[0.16] bg-[#0F0F16]/95 px-3.5 py-2.5 shadow-2xl shadow-black/80 backdrop-blur-xl sm:inset-x-auto sm:left-5 sm:bottom-5 sm:min-w-[300px]"
      role="region"
      aria-label={`${title} minimized bar`}
    >
      <button
        type="button"
        onClick={onRestore}
        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
      >
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${accentClass} shadow-sm`} />
        <span className="min-w-0">
          <span className="block truncate text-xs font-semibold text-white">{title}</span>
          {subtitle && (
            <span className="block truncate text-[10px] text-zinc-400">{subtitle}</span>
          )}
        </span>
      </button>
      <WindowControls
        compact
        label={title}
        isMinimized
        onMinimize={onRestore}
        onMaximize={onMaximize}
        onClose={onClose}
      />
    </div>
  );
}
