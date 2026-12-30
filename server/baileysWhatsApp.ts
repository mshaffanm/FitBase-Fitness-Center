import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
  type WASocket,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import QRCode from 'qrcode';
import { getSupabaseAdmin } from './supabase.ts';
import { computeDaysRemaining, mapProfileRow } from './store.ts';
import type { NotificationLogEntry, PaymentMethod, UserProfile } from '../src/types.ts';

export type BaileysConnectionState = 'disconnected' | 'connecting' | 'qr' | 'connected';

export interface BaileysStatusPayload {
  state: BaileysConnectionState;
  connectedPhone: string | null;
  qrDataUrl: string | null;
  lastConnectedAt: string | null;
  lastError: string | null;
}

export interface BaileysSendResult {
  sent: boolean;
  provider: 'Baileys WhatsApp' | 'WhatsApp Dispatch Queue';
  deliveryStatus: NotificationLogEntry['deliveryStatus'];
  providerMessageId?: string;
  error?: string;
}

export interface TwoDayReminderItemResult {
  memberId: string;
  memberCode: string;
  memberName: string;
  phone: string;
  subscriptionEndDate: string;
  status: 'sent' | 'failed' | 'queued' | 'skipped';
  providerMessageId?: string;
  error?: string;
  logId?: string;
}

export interface TwoDayReminderSweepResult {
  targetDate: string;
  matchedCount: number;
  sentCount: number;
  failedCount: number;
  queuedCount: number;
  skippedCount: number;
  results: TwoDayReminderItemResult[];
}

export interface PaymentConfirmationParams {
  member: UserProfile;
  amountPkr: number;
  method: PaymentMethod | string;
  transactionRef: string;
  billingMonth: string;
  subscriptionEndDate: string;
  confirmedBy: string;
}

const DEFAULT_AUTH_DIR = path.resolve(process.cwd(), process.env.BAILEYS_AUTH_DIR || '.baileys_auth');
const logger = pino({ level: 'silent' });

let activeSocket: WASocket | null = null;
let connectingPromise: Promise<BaileysStatusPayload> | null = null;
let connectionState: BaileysConnectionState = 'disconnected';
let connectedPhone: string | null = null;
let qrDataUrl: string | null = null;
let lastConnectedAt: string | null = null;
let lastError: string | null = null;
let manualDisconnect = false;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

/** Normalizes Pakistan/international phone numbers to digits only (e.g. "923128330203"). */
export function normalizeWhatsAppDigits(rawPhone: string): string {
  const digits = (rawPhone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0') && digits.length >= 10) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `92${digits}`;
  return digits;
}

/** Converts a phone number to a Baileys WhatsApp JID (`<digits>@s.whatsapp.net`). */
export function toWhatsAppJid(rawPhone: string): string | null {
  const digits = normalizeWhatsAppDigits(rawPhone);
  if (!digits || digits.length < 10 || digits.length > 15) return null;
  return `${digits}@s.whatsapp.net`;
}

/** Returns true when a persisted Baileys multi-device session exists on disk. */
export function hasSavedBaileysSession(): boolean {
  try {
    return fs.existsSync(path.join(DEFAULT_AUTH_DIR, 'creds.json'));
  } catch {
    return false;
  }
}

/** Returns YYYY-MM-DD shifted forward by `daysAhead` calendar days in UTC. */
export function getIsoDateDaysFromToday(daysAhead: number): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

export function getBaileysStatus(): BaileysStatusPayload {
  return {
    state: connectionState,
    connectedPhone,
    qrDataUrl,
    lastConnectedAt,
    lastError,
  };
}

export function isBaileysConnected(): boolean {
  return connectionState === 'connected' && activeSocket !== null;
}

function getDisconnectStatusCode(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const output = (err as { output?: { statusCode?: number } }).output;
  return typeof output?.statusCode === 'number' ? output.statusCode : undefined;
}

/**
 * Starts the Baileys WhatsApp Web multi-device socket.
 * Auth keys are stored safely outside `public/` in `.baileys_auth/` (gitignored).
 */
export async function connectBaileys(): Promise<BaileysStatusPayload> {
  if (activeSocket && (connectionState === 'connected' || connectionState === 'connecting' || connectionState === 'qr')) {
    return getBaileysStatus();
  }
  if (connectingPromise) {
    return connectingPromise;
  }

  manualDisconnect = false;
  connectionState = 'connecting';
  lastError = null;
  qrDataUrl = null;

  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  connectingPromise = (async () => {
    try {
      fs.mkdirSync(DEFAULT_AUTH_DIR, { recursive: true, mode: 0o700 });
      const { state, saveCreds } = await useMultiFileAuthState(DEFAULT_AUTH_DIR);

      let version: [number, number, number] | undefined;
      try {
        const latest = await fetchLatestBaileysVersion();
        version = latest.version;
      } catch {
        version = undefined;
      }

      if (manualDisconnect) {
        connectionState = 'disconnected';
        return getBaileysStatus();
      }

      const sock = makeWASocket({
        auth: state,
        logger,
        version,
        browser: ['FitBase Fitness Center', 'Server', '1.0.0'],
        syncFullHistory: false,
        markOnlineOnConnect: false,
      });

      activeSocket = sock;

      sock.ev.on('creds.update', () => {
        saveCreds().catch((err) => {
          console.error('[Baileys] Failed to persist credentials:', err instanceof Error ? err.message : err);
        });
      });

      sock.ev.on('connection.update', (update) => {
        if (activeSocket !== sock) return;
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          connectionState = 'qr';
          void QRCode.toDataURL(qr, { width: 280, margin: 1 })
            .then((url) => {
              if (activeSocket === sock && connectionState === 'qr') {
                qrDataUrl = url;
              }
            })
            .catch((qrErr) => {
              console.error(
                '[Baileys] Failed to render QR data URL:',
                qrErr instanceof Error ? qrErr.message : qrErr
              );
              if (activeSocket === sock) {
                qrDataUrl = null;
              }
            });
        }

        if (connection === 'open') {
          connectionState = 'connected';
          qrDataUrl = null;
          lastError = null;
          lastConnectedAt = new Date().toISOString();
          const meId = sock.user?.id || '';
          connectedPhone = meId ? meId.split(':')[0].split('@')[0] : null;
        }

        if (connection === 'close') {
          const statusCode = getDisconnectStatusCode(lastDisconnect?.error);
          const loggedOut = statusCode === DisconnectReason.loggedOut;
          const restartRequired = statusCode === DisconnectReason.restartRequired;
          const connectionReplaced = statusCode === DisconnectReason.connectionReplaced;
          activeSocket = null;
          connectedPhone = null;

          if (loggedOut) {
            connectionState = 'disconnected';
            qrDataUrl = null;
            lastError = 'WhatsApp session logged out. Scan a new QR code to reconnect.';
            try {
              fs.rmSync(DEFAULT_AUTH_DIR, { recursive: true, force: true });
            } catch {
              // Non-fatal auth dir cleanup
            }
            return;
          }

          if (connectionReplaced) {
            connectionState = 'disconnected';
            qrDataUrl = null;
            lastError =
              'WhatsApp session was opened in another location. Click Connect to reclaim this server session.';
            return;
          }

          if (restartRequired) {
            connectionState = 'connecting';
            qrDataUrl = null;
            lastError = null;
            if (!manualDisconnect) {
              reconnectTimer = setTimeout(() => {
                connectBaileys().catch((err) => {
                  console.error(
                    '[Baileys] Post-pairing restart failed:',
                    err instanceof Error ? err.message : err
                  );
                });
              }, 300);
            }
            return;
          }

          connectionState = 'disconnected';
          lastError =
            lastDisconnect?.error instanceof Error
              ? lastDisconnect.error.message
              : 'WhatsApp connection closed.';

          if (!manualDisconnect) {
            reconnectTimer = setTimeout(() => {
              connectBaileys().catch((err) => {
                console.error('[Baileys] Reconnect failed:', err instanceof Error ? err.message : err);
              });
            }, 5_000);
          }
        }
      });
    } catch (err) {
      connectionState = 'disconnected';
      activeSocket = null;
      lastError = err instanceof Error ? err.message : 'Unable to start Baileys WhatsApp client.';
    } finally {
      connectingPromise = null;
    }

    return getBaileysStatus();
  })();

  return connectingPromise;
}

export async function disconnectBaileys(clearSession = false): Promise<BaileysStatusPayload> {
  manualDisconnect = true;
  connectingPromise = null;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  const sock = activeSocket;
  activeSocket = null;

  if (sock) {
    try {
      if (clearSession) {
        await sock.logout();
      } else {
        sock.end(undefined);
      }
    } catch {
      // Non-fatal socket shutdown
    }
  }

  if (clearSession) {
    try {
      fs.rmSync(DEFAULT_AUTH_DIR, { recursive: true, force: true });
    } catch {
      // Non-fatal cleanup
    }
  }

  connectionState = 'disconnected';
  connectedPhone = null;
  qrDataUrl = null;
  return getBaileysStatus();
}

/**
 * Sends a WhatsApp text message via the active Baileys socket.
 * If Baileys is not linked yet, returns a clean queued status without throwing.
 */
export async function sendBaileysWhatsAppMessage(
  toPhoneRaw: string,
  message: string
): Promise<BaileysSendResult> {
  if (!isBaileysConnected() || !activeSocket) {
    return {
      sent: false,
      provider: 'WhatsApp Dispatch Queue',
      deliveryStatus: 'Queued (Configure API Token)',
      error: 'Baileys WhatsApp is not connected. Call POST /api/staff/whatsapp/connect and scan the QR code.',
    };
  }

  const jid = toWhatsAppJid(toPhoneRaw);
  if (!jid) {
    return {
      sent: false,
      provider: 'Baileys WhatsApp',
      deliveryStatus: 'Failed',
      error: `Invalid recipient phone number: "${toPhoneRaw}"`,
    };
  }

  const sock = activeSocket;
  const withTimeout = async <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<T>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms.`)), ms);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  try {
    const check = await withTimeout(sock.onWhatsApp(jid), 10_000, 'WhatsApp lookup');
    const exists = Array.isArray(check) && check.length > 0 ? check[0] : null;
    if (exists && exists.exists === false) {
      return {
        sent: false,
        provider: 'Baileys WhatsApp',
        deliveryStatus: 'Failed',
        error: `Number "${toPhoneRaw}" is not registered on WhatsApp.`,
      };
    }
    const targetJid = exists?.exists && exists.jid ? exists.jid : jid;

    const sentMsg = await withTimeout(
      sock.sendMessage(targetJid, { text: message }),
      15_000,
      'WhatsApp message dispatch'
    );
    return {
      sent: true,
      provider: 'Baileys WhatsApp',
      deliveryStatus: 'Delivered',
      providerMessageId: sentMsg?.key?.id || undefined,
    };
  } catch (err) {
    return {
      sent: false,
      provider: 'Baileys WhatsApp',
      deliveryStatus: 'Failed',
      error: err instanceof Error ? err.message : 'Failed to send WhatsApp message via Baileys.',
    };
  }
}

export function buildTwoDayExpiryReminderText(member: UserProfile): string {
  return (
    `Assalam-o-Alaikum ${member.name} (${member.memberCode}), ` +
    `this is a reminder from FitBase Fitness Center that your ${member.membershipTier} ` +
    `membership expires in 2 days on ${member.subscriptionEndDate}. ` +
    `Renewal dues: PKR ${member.monthlyFeePkr.toLocaleString('en-PK')}. ` +
    `Please renew via JazzCash/EasyPaisa in the Member Portal or at Reception ` +
    `(Near Marhaba Mart, Green Avenue, East Canal Road, Faisalabad · 0312-8330203) ` +
    `so your biometric entrance access stays active.`
  );
}

export function buildPaymentConfirmationText(params: PaymentConfirmationParams): string {
  const { member, amountPkr, method, transactionRef, billingMonth, subscriptionEndDate } = params;
  return (
    `Assalam-o-Alaikum ${member.name} (${member.memberCode}), ` +
    `your FitBase Fitness Center fee payment of PKR ${amountPkr.toLocaleString('en-PK')} ` +
    `for ${billingMonth} via ${method} (Ref: ${transactionRef}) is CONFIRMED. ` +
    `Your ${member.membershipTier} membership is active through ${subscriptionEndDate} ` +
    `and biometric entrance access is enabled. Thank you for training with FitBase — AC On. Excuses Off.`
  );
}

/**
 * FEATURE 1 — Subscription Expiry Automation:
 * 1. Queries Supabase for active members whose subscription expires in exactly 2 days.
 * 2. Sends an automated WhatsApp reminder via Baileys.
 * 3. Logs status into `notification_logs` and updates `profiles.last_reminder_sent_at`
 *    so both Reception and Admin portals immediately reflect the reminder status.
 */
export async function sendTwoDayExpirationRemindersViaBaileys(options?: {
  triggerType?: 'Daily Cron' | 'Manual Run';
  forceResendToday?: boolean;
}): Promise<TwoDayReminderSweepResult> {
  const triggerType = options?.triggerType ?? 'Daily Cron';
  const forceResendToday = options?.forceResendToday ?? false;
  const supabase = getSupabaseAdmin();
  const targetDate = getIsoDateDaysFromToday(2);
  const today = new Date().toISOString().slice(0, 10);

  const { data: rows, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('role', 'member')
    .eq('membership_active', true)
    .eq('subscription_end_date', targetDate)
    .order('member_code', { ascending: true });

  if (error) {
    throw new Error(`Failed to query members expiring in 2 days: ${error.message}`);
  }

  const expiringMembers = (rows || []).map((row) =>
    mapProfileRow(row as Record<string, unknown>)
  );

  const results: TwoDayReminderItemResult[] = [];
  let sentCount = 0;
  let failedCount = 0;
  let queuedCount = 0;
  let skippedCount = 0;

  for (const member of expiringMembers) {
    if (!forceResendToday && member.lastReminderSentAt?.startsWith(today)) {
      skippedCount += 1;
      results.push({
        memberId: member.id,
        memberCode: member.memberCode,
        memberName: member.name,
        phone: member.phone,
        subscriptionEndDate: member.subscriptionEndDate,
        status: 'skipped',
      });
      continue;
    }

    const messagePreview = buildTwoDayExpiryReminderText(member);
    const digits = normalizeWhatsAppDigits(member.phone) || '923128330203';
    const whatsappDeepLink = `https://wa.me/${digits}?text=${encodeURIComponent(messagePreview)}`;
    const now = new Date().toISOString();
    const logId = `ntf-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;

    const sendRes = await sendBaileysWhatsAppMessage(member.phone, messagePreview);

    const { error: logErr } = await supabase.from('notification_logs').insert({
      id: logId,
      member_id: member.id,
      member_name: member.name,
      member_code: member.memberCode,
      phone: member.phone,
      channel: 'WhatsApp',
      provider: sendRes.provider,
      days_remaining: computeDaysRemaining(member.subscriptionEndDate),
      subscription_end_date: member.subscriptionEndDate,
      message_preview: messagePreview,
      delivery_status: sendRes.deliveryStatus,
      provider_message_id: sendRes.providerMessageId || null,
      whatsapp_deep_link: whatsappDeepLink,
      dispatched_at: now,
      trigger_type: triggerType,
    });
    if (logErr) {
      console.error(`[Baileys] Failed to insert notification_logs row (${logId}):`, logErr.message);
    }

    // Only mark last_reminder_sent_at when WhatsApp actually delivered the message so
    // queued/failed attempts remain eligible for retry once Baileys is linked.
    if (sendRes.sent) {
      const { error: profErr } = await supabase
        .from('profiles')
        .update({ last_reminder_sent_at: now })
        .eq('id', member.id);
      if (profErr) {
        console.error(
          `[Baileys] Failed to update last_reminder_sent_at for ${member.memberCode}:`,
          profErr.message
        );
      }
    }

    if (sendRes.sent) {
      sentCount += 1;
      results.push({
        memberId: member.id,
        memberCode: member.memberCode,
        memberName: member.name,
        phone: member.phone,
        subscriptionEndDate: member.subscriptionEndDate,
        status: 'sent',
        providerMessageId: sendRes.providerMessageId,
        logId,
      });
    } else if (sendRes.deliveryStatus === 'Queued (Configure API Token)') {
      queuedCount += 1;
      results.push({
        memberId: member.id,
        memberCode: member.memberCode,
        memberName: member.name,
        phone: member.phone,
        subscriptionEndDate: member.subscriptionEndDate,
        status: 'queued',
        error: sendRes.error,
        logId,
      });
    } else {
      failedCount += 1;
      results.push({
        memberId: member.id,
        memberCode: member.memberCode,
        memberName: member.name,
        phone: member.phone,
        subscriptionEndDate: member.subscriptionEndDate,
        status: 'failed',
        error: sendRes.error,
        logId,
      });
    }
  }

  return {
    targetDate,
    matchedCount: expiringMembers.length,
    sentCount,
    failedCount,
    queuedCount,
    skippedCount,
    results,
  };
}

/**
 * FEATURE 2 — Fee Payment Confirmation:
 * Sends an automated WhatsApp payment confirmation via Baileys when a fee payment
 * (online or cash) is confirmed in the Reception or Admin portal, and logs it to
 * `notification_logs` (using `trigger_type: 'Manual Run'` for SQL CHECK compatibility).
 */
export async function sendPaymentConfirmationViaBaileys(
  params: PaymentConfirmationParams
): Promise<NotificationLogEntry> {
  const { member, subscriptionEndDate } = params;
  const now = new Date().toISOString();
  const messagePreview = buildPaymentConfirmationText(params);
  const digits = normalizeWhatsAppDigits(member.phone) || '923128330203';
  const whatsappDeepLink = `https://wa.me/${digits}?text=${encodeURIComponent(messagePreview)}`;
  const sendRes = await sendBaileysWhatsAppMessage(member.phone, messagePreview);

  const providerLabel: NotificationLogEntry['provider'] =
    sendRes.provider === 'Baileys WhatsApp'
      ? 'Baileys WhatsApp · Payment Confirmation'
      : 'WhatsApp Dispatch Queue · Payment Confirmation';

  const logEntry: NotificationLogEntry = {
    id: `ntf-pay-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    memberId: member.id,
    memberName: member.name,
    memberCode: member.memberCode,
    phone: member.phone,
    channel: 'WhatsApp',
    provider: providerLabel,
    daysRemaining: computeDaysRemaining(subscriptionEndDate),
    subscriptionEndDate,
    messagePreview,
    deliveryStatus: sendRes.deliveryStatus,
    providerMessageId: sendRes.providerMessageId,
    whatsappDeepLink,
    dispatchedAt: now,
    triggerType: 'Manual Run',
  };

  const supabase = getSupabaseAdmin();
  const { error: payLogErr } = await supabase.from('notification_logs').insert({
    id: logEntry.id,
    member_id: logEntry.memberId,
    member_name: logEntry.memberName,
    member_code: logEntry.memberCode,
    phone: logEntry.phone,
    channel: logEntry.channel,
    provider: logEntry.provider,
    days_remaining: logEntry.daysRemaining,
    subscription_end_date: logEntry.subscriptionEndDate,
    message_preview: logEntry.messagePreview,
    delivery_status: logEntry.deliveryStatus,
    provider_message_id: logEntry.providerMessageId || null,
    whatsapp_deep_link: logEntry.whatsappDeepLink || null,
    dispatched_at: logEntry.dispatchedAt,
    trigger_type: logEntry.triggerType,
  });
  if (payLogErr) {
    console.error(`[Baileys] Failed to log payment confirmation (${logEntry.id}):`, payLogErr.message);
  }

  return logEntry;
}
