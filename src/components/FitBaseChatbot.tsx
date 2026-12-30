import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Calendar,
  Clock,
  CreditCard,
  Fingerprint,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
import { api } from '../api';
import { FitBaseLogo } from './Brand';
import { MinimizedDock, WindowControls } from './WindowControls';

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

const STARTER_PROMPTS = [
  {
    label: 'Packages & Fees',
    prompt: 'What are all membership packages & PKR prices?',
    icon: CreditCard,
  },
  {
    label: 'Ladies Hours',
    prompt: 'What are the Ladies-Only hours and weekly classes?',
    icon: Clock,
  },
  {
    label: 'Payments & Gate',
    prompt: 'How do JazzCash/EasyPaisa payments & biometric check-in work?',
    icon: Fingerprint,
  },
  {
    label: 'Friday Timing',
    prompt: 'Is FitBase open on Friday?',
    icon: Calendar,
  },
];

const INITIAL_WELCOME: ChatMessage = {
  id: 'welcome',
  role: 'model',
  text: 'Welcome to FitBase Fitness Center (Green Avenue, Faisalabad). Ask me anything about our 5 membership packages, Summer Co-Ed & Ladies-Only timings, twice-daily female classes, JazzCash/EasyPaisa/Bank transfers, or biometric fingerprint check-in policies.',
};

function renderFormattedReply(text: string) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return null;
        const clean = trimmed.replace(/\*\*(.*?)\*\*/g, '$1');
        if (clean.startsWith('- ') || clean.startsWith('* ') || clean.startsWith('• ')) {
          return (
            <div key={i} className="flex items-start gap-2 pl-0.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500 shadow-[0_0_6px_rgba(225,29,46,0.75)]" />
              <span>{clean.slice(2)}</span>
            </div>
          );
        }
        return <p key={i}>{clean}</p>;
      })}
    </div>
  );
}

export function useFitBaseChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_WELCOME]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || busy) return;

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      text,
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    if (!rawText) setInput('');
    setBusy(true);
    setError(null);

    try {
      const res = await api.chatWithFitBase({
        message: text,
        history: historyPayload,
      });

      const modelMsg: ChatMessage = {
        id: `mod-${Date.now()}`,
        role: 'model',
        text: res.reply,
      };
      setMessages((prev) => [...prev, modelMsg]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach FitBase AI Concierge.';
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  const resetChat = () => {
    setMessages([INITIAL_WELCOME]);
    setError(null);
    setInput('');
  };

  return { messages, input, setInput, busy, error, sendMessage, resetChat };
}

interface FitBaseChatPanelProps {
  messages: ChatMessage[];
  input: string;
  onChangeInput: (val: string) => void;
  busy: boolean;
  error: string | null;
  onSend: (rawText?: string) => Promise<void>;
  onReset: () => void;
  compact?: boolean;
  isMaximized?: boolean;
  onMinimize?: () => void;
  onMaximize?: () => void;
  onClose?: () => void;
}

export function FitBaseChatPanel({
  messages,
  input,
  onChangeInput,
  busy,
  error,
  onSend,
  onReset,
  compact = false,
  isMaximized: externalMaximized,
  onMinimize: externalMinimize,
  onMaximize: externalMaximize,
  onClose: externalClose,
}: FitBaseChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [localMinimized, setLocalMinimized] = useState(false);
  const [localMaximized, setLocalMaximized] = useState(false);
  const [localClosed, setLocalClosed] = useState(false);

  const isInlineStandalone =
    externalMinimize === undefined &&
    externalMaximize === undefined &&
    externalClose === undefined;

  const minimized = isInlineStandalone ? localMinimized : false;
  const maximized = isInlineStandalone ? localMaximized : Boolean(externalMaximized);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, busy, minimized, maximized]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void onSend();
  };

  const handleMinimize = externalMinimize ?? (() => {
    setLocalMaximized(false);
    setLocalMinimized((v) => !v);
  });
  const handleMaximize = externalMaximize ?? (() => {
    setLocalMinimized(false);
    setLocalMaximized((v) => !v);
  });
  const handleClose = externalClose ?? (() => {
    setLocalMaximized(false);
    setLocalMinimized(false);
    setLocalClosed(true);
  });

  if (isInlineStandalone && localClosed) {
    return (
      <div className="ai-concierge-shell flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/[0.12] p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <FitBaseLogo size="sm" glow />
          <div>
            <p className="font-display text-xl font-bold tracking-wide text-white">
              FITBASE AI CONCIERGE
            </p>
            <p className="text-xs text-zinc-400">
              Assistant panel is closed. Reopen anytime for fees, timings &amp; biometric help.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setLocalClosed(false)}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D2E] to-red-700 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-red-950/50 transition-all hover:from-red-500 hover:to-red-600"
        >
          <Sparkles className="h-4 w-4" />
          <span>Open AI Concierge</span>
        </button>
      </div>
    );
  }

  const panelContent = (
    <div
      className={`ai-concierge-shell flex flex-col overflow-hidden border border-white/[0.12] ${
        maximized
          ? 'h-full w-full rounded-none sm:rounded-2xl'
          : compact
            ? 'h-full max-h-[78dvh] w-full rounded-2xl'
            : 'w-full rounded-2xl'
      }`}
    >
      {/* Header */}
      <div className="relative flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.09] bg-[#08080D]/90 px-3.5 py-3 backdrop-blur-md sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative shrink-0">
            <FitBaseLogo size="sm" glow />
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#08080D] bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate font-display text-lg font-bold tracking-wide text-white leading-none sm:text-xl">
                FIT<span className="text-[#E11D2E]">BASE</span> AI
              </p>
              <span className="hidden items-center gap-1 rounded-md border border-yellow-400/30 bg-yellow-400/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-yellow-300 sm:inline-flex">
                <Sparkles className="h-2.5 w-2.5" />
                Concierge
              </span>
            </div>
            <p className="mt-1 truncate text-[11px] text-zinc-400">
              Packages · Timings · Female Classes · Biometrics
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onReset}
            title="New conversation"
            aria-label="Reset AI conversation"
            className="inline-flex h-9 min-w-[36px] items-center justify-center gap-1 rounded-xl border border-white/[0.12] bg-zinc-900/90 px-2.5 text-[11px] font-semibold text-zinc-300 transition-colors hover:border-white/30 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <WindowControls
            compact
            label="FitBase AI"
            isMaximized={maximized}
            isMinimized={minimized}
            onMinimize={handleMinimize}
            onMaximize={handleMaximize}
            onClose={handleClose}
          />
        </div>
      </div>

      {!minimized && (
        <>
          {/* Messages Feed */}
          <div
            ref={scrollRef}
            className={`flex-1 space-y-4 overflow-y-auto px-3.5 py-4 sm:px-5 ${
              maximized
                ? 'min-h-0'
                : compact
                  ? 'h-[42dvh] min-h-[220px] max-h-[380px] sm:h-80'
                  : 'h-[340px] sm:h-[400px]'
            }`}
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-end gap-2.5 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'model' && (
                  <div className="mb-0.5 hidden shrink-0 sm:block">
                    <FitBaseLogo size="sm" className="!h-7 !w-7 !rounded-lg" />
                  </div>
                )}

                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-3 text-[13px] leading-relaxed sm:max-w-[82%] ${
                    msg.role === 'user'
                      ? 'rounded-br-md border border-red-400/40 bg-gradient-to-br from-[#E11D2E] to-[#A61422] font-medium text-white shadow-lg shadow-red-950/45'
                      : 'rounded-bl-md border border-white/[0.1] bg-[#14141C] text-zinc-100 shadow-md shadow-black/40'
                  }`}
                >
                  {msg.role === 'model' ? renderFormattedReply(msg.text) : msg.text}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex items-end gap-2.5 justify-start">
                <div className="mb-0.5 hidden shrink-0 sm:block">
                  <FitBaseLogo size="sm" className="!h-7 !w-7 !rounded-lg" />
                </div>
                <div className="flex items-center gap-3 rounded-2xl rounded-bl-md border border-white/[0.1] bg-[#14141C] px-4 py-3 text-xs text-zinc-300">
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="fb-typing-dot h-2 w-2 rounded-full bg-[#E11D2E]" />
                    <span className="fb-typing-dot h-2 w-2 rounded-full bg-yellow-400" />
                    <span className="fb-typing-dot h-2 w-2 rounded-full bg-[#E11D2E]" />
                  </span>
                  <span>Checking FitBase rates &amp; live schedule...</span>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/45 bg-red-500/12 px-4 py-3 text-xs font-medium text-red-200"
              >
                {error}
              </div>
            )}
          </div>

          {/* Quick Prompt Grid */}
          {messages.length <= 2 && (
            <div className="border-t border-white/[0.08] bg-[#08080D]/80 px-3.5 py-3 sm:px-5">
              <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                <Sparkles className="h-3 w-3 text-yellow-400" />
                <span>Quick Ask Shortcuts</span>
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {STARTER_PROMPTS.map(({ label, prompt, icon: Icon }) => (
                  <button
                    key={label}
                    type="button"
                    disabled={busy}
                    onClick={() => void onSend(prompt)}
                    className="group flex min-h-[42px] items-center gap-2.5 rounded-xl border border-white/[0.1] bg-[#12121A] px-3 py-2 text-left transition-all hover:border-red-500/60 hover:bg-[#191217] active:scale-[0.99] disabled:opacity-50"
                  >
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-zinc-900 text-yellow-400 transition-colors group-hover:border-red-500/50 group-hover:bg-red-600/20 group-hover:text-red-300">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-white">
                        {label}
                      </span>
                      <span className="block truncate text-[10px] text-zinc-400">{prompt}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-white/[0.09] bg-[#07070B] p-3 sm:px-4"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => onChangeInput(e.target.value)}
              placeholder="Ask fees, Ladies timing, JazzCash, biometrics..."
              className="min-h-[46px] min-w-0 flex-1 rounded-xl border border-white/[0.14] bg-[#12121A] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/25"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send question to FitBase AI"
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E11D2E] to-red-700 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-red-950/45 transition-all hover:from-red-500 hover:to-red-600 active:scale-95 disabled:opacity-45"
            >
              <Send className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </>
      )}
    </div>
  );

  if (isInlineStandalone && localMaximized) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="FitBase AI Concierge Fullscreen"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-0 backdrop-blur-md sm:p-5"
      >
        <div className="h-[100dvh] w-full sm:h-[88dvh] sm:max-w-4xl">{panelContent}</div>
      </div>
    );
  }

  return panelContent;
}

export function FitBaseFloatingChatbot({
  chat,
}: {
  chat: ReturnType<typeof useFitBaseChat>;
}) {
  const [windowState, setWindowState] = useState<'closed' | 'open' | 'minimized' | 'maximized'>(
    'closed'
  );

  if (windowState === 'minimized') {
    return (
      <MinimizedDock
        title="FitBase AI Concierge"
        subtitle="Tap to resume chat"
        accentClass="bg-emerald-400"
        onRestore={() => setWindowState('open')}
        onMaximize={() => setWindowState('maximized')}
        onClose={() => setWindowState('closed')}
      />
    );
  }

  if (windowState === 'maximized') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="FitBase AI Concierge Fullscreen"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-0 backdrop-blur-md sm:p-5"
      >
        <div className="h-[100dvh] w-full sm:h-[88dvh] sm:max-w-4xl">
          <FitBaseChatPanel
            messages={chat.messages}
            input={chat.input}
            onChangeInput={chat.setInput}
            busy={chat.busy}
            error={chat.error}
            onSend={chat.sendMessage}
            onReset={chat.resetChat}
            isMaximized
            onMinimize={() => setWindowState('minimized')}
            onMaximize={() => setWindowState('open')}
            onClose={() => setWindowState('closed')}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-3 sm:bottom-5 sm:right-5">
      {windowState === 'open' && (
        <div className="w-[calc(100vw-2rem)] max-w-md shadow-2xl shadow-black/85">
          <FitBaseChatPanel
            messages={chat.messages}
            input={chat.input}
            onChangeInput={chat.setInput}
            busy={chat.busy}
            error={chat.error}
            onSend={chat.sendMessage}
            onReset={chat.resetChat}
            compact
            onMinimize={() => setWindowState('minimized')}
            onMaximize={() => setWindowState('maximized')}
            onClose={() => setWindowState('closed')}
          />
        </div>
      )}

      {windowState === 'closed' && (
        <button
          type="button"
          onClick={() => setWindowState('open')}
          aria-label="Open FitBase AI Concierge"
          className="group inline-flex min-h-[48px] items-center gap-2.5 rounded-2xl border border-red-400/50 bg-gradient-to-r from-[#E11D2E] to-red-700 px-4 py-3 text-xs font-bold tracking-wide text-white shadow-[0_12px_36px_-8px_rgba(225,29,46,0.75)] transition-all hover:-translate-y-0.5 hover:from-red-500 hover:to-red-600 active:scale-95"
        >
          <span className="relative flex h-6 w-6 items-center justify-center rounded-lg bg-white/15">
            <MessageSquare className="h-3.5 w-3.5 shrink-0" />
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]"
            />
          </span>
          <span>Ask FitBase AI</span>
        </button>
      )}
    </div>
  );
}
