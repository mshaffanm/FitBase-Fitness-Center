import crypto from 'node:crypto';
import { getSupabaseAdmin } from './supabase.ts';
import {
  getBiometricSalt,
  getProfileById,
  hashBiometricSignal,
  isMembershipExpired,
  isValidHardwareBiometricSignal,
  mapAttendanceRow,
  mapBiometricRow,
  mapProfileRow,
  sanitizeBiometricRow,
} from './store.ts';
import type {
  AttendanceLog,
  BiometricCaptureProtocol,
  DoorControllerCommand,
  UserProfile,
} from '../src/types.ts';

export type AccessDecision = 'ALLOW_UNLOCK' | 'DENY_LOCKED';

export interface EntranceGateVerificationInput {
  memberId?: string;
  memberCode?: string;
  rawSignal?: string;
  credentialId?: string;
  biometricType?: 'fingerprint' | 'face';
  deviceName?: string;
  hardwareSerial?: string;
  captureProtocol?: BiometricCaptureProtocol;
  zoneOrClass?: string;
  matchConfidence?: number;
  operatorName: string;
}

export interface EntranceGateVerificationResult {
  matched: boolean;
  accessDecision: AccessDecision;
  doorLocked: boolean;
  doorCommand: DoorControllerCommand;
  alertLevel: 'clear' | 'pending_review' | 'overdue' | 'unauthorized';
  alertMessage: string;
  member: UserProfile | null;
  attendanceEntry: AttendanceLog | null;
}

function getDoorControllerSecret(): string {
  return (
    process.env.DOOR_CONTROLLER_SECRET?.trim() ||
    process.env.HARDWARE_AGENT_KEY?.trim() ||
    getBiometricSalt()
  );
}

function isAllowedControllerUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Generates an HMAC-SHA256 signed command payload for a physical door/turnstile relay controller.
 */
export function buildDoorControllerCommand(params: {
  decision: AccessDecision;
  memberCode: string;
  deviceId: string;
  reason: string;
}): DoorControllerCommand {
  const pulseDurationMs = Number(process.env.DOOR_UNLOCK_DURATION_MS || 4000);
  const clampedPulse = Number.isFinite(pulseDurationMs)
    ? Math.min(15_000, Math.max(1000, Math.round(pulseDurationMs)))
    : 4000;

  const command: DoorControllerCommand['command'] =
    params.decision === 'ALLOW_UNLOCK' ? 'UNLOCK' : 'KEEP_LOCKED';
  const relayAction: DoorControllerCommand['relayAction'] =
    command === 'UNLOCK' ? 'PULSE_OPEN' : 'LOCK_DENY';
  const timestamp = new Date().toISOString();
  const nonce = crypto.randomBytes(8).toString('hex');
  const signingInput = `${command}|${params.deviceId}|${params.memberCode}|${clampedPulse}|${timestamp}|${nonce}`;
  const hmacSignature = crypto
    .createHmac('sha256', getDoorControllerSecret())
    .update(signingInput)
    .digest('hex');

  return {
    command,
    relayAction,
    pulseDurationMs: command === 'UNLOCK' ? clampedPulse : 0,
    alarmBuzzer: command === 'KEEP_LOCKED',
    deviceId: params.deviceId,
    memberCode: params.memberCode,
    reason: params.reason,
    timestamp,
    nonce,
    hmacSignature,
    dispatchedToController: false,
  };
}

/**
 * Optionally pushes the signed door command to a local/LAN relay controller HTTP endpoint.
 * Non-blocking: returns updated `dispatchedToController` flag without crashing verification.
 */
export async function dispatchDoorCommandToController(
  doorCommand: DoorControllerCommand
): Promise<DoorControllerCommand> {
  const controllerUrl = process.env.DOOR_CONTROLLER_URL?.trim();
  if (!controllerUrl || !isAllowedControllerUrl(controllerUrl)) {
    return doorCommand;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-FitBase-Signature': doorCommand.hmacSignature,
    };
    if (process.env.HARDWARE_AGENT_KEY?.trim()) {
      headers['X-Hardware-Agent-Key'] = process.env.HARDWARE_AGENT_KEY.trim();
    }

    const res = await fetch(controllerUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(doorCommand),
      signal: controller.signal,
    });

    return {
      ...doorCommand,
      dispatchedToController: res.ok,
      controllerStatusCode: res.status,
    };
  } catch {
    return {
      ...doorCommand,
      dispatchedToController: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Evaluates a member's active subscription & fee status and produces the signed gate decision.
 * Door unlocks ONLY when: membership_active === true, not expired, and fee_status === 'Paid'.
 */
export function evaluateMemberGateAccess(member: UserProfile): {
  decision: AccessDecision;
  accessOutcome: 'Granted' | 'Denied - Unpaid' | 'Denied - Expired' | 'Denied - Inactive';
  alertLevel: 'clear' | 'pending_review' | 'overdue' | 'unauthorized';
  reason: string;
} {
  if (member.membershipActive === false) {
    return {
      decision: 'DENY_LOCKED',
      accessOutcome: 'Denied - Inactive',
      alertLevel: 'unauthorized',
      reason: `Membership for ${member.memberCode} is suspended/inactive. Door remains locked.`,
    };
  }

  if (isMembershipExpired(member)) {
    return {
      decision: 'DENY_LOCKED',
      accessOutcome: 'Denied - Expired',
      alertLevel: 'overdue',
      reason: `Membership expired on ${member.subscriptionEndDate}. Please renew at Reception. Door remains locked.`,
    };
  }

  if (member.feeStatus !== 'Paid') {
    return {
      decision: 'DENY_LOCKED',
      accessOutcome: 'Denied - Unpaid',
      alertLevel: member.feeStatus === 'Pending Verification' ? 'pending_review' : 'overdue',
      reason:
        member.feeStatus === 'Pending Verification'
          ? `Fee payment is Pending Verification. Please confirm at Reception before entry. Door remains locked.`
          : `Monthly fee of PKR ${member.monthlyFeePkr.toLocaleString('en-PK')} is ${member.feeStatus}. Door remains locked.`,
    };
  }

  return {
    decision: 'ALLOW_UNLOCK',
    accessOutcome: 'Granted',
    alertLevel: 'clear',
    reason: `Fee status is Paid and membership is active through ${member.subscriptionEndDate}. Gate unlocked.`,
  };
}

/**
 * FEATURE 3 — Biometric Access Control Security System:
 * Complete entrance gate verification for fingerprint or face scans.
 * - Matches credential/template hash (or memberId/memberCode from a trusted edge reader) against Supabase.
 * - Verifies active subscription AND `fee_status === 'Paid'`.
 * - Paid & Active -> generates HMAC-signed `UNLOCK` command, dispatches to controller (if configured), logs entry.
 * - Unpaid / Expired / Inactive -> generates `KEEP_LOCKED` command with alarm flag, logs unauthorized attempt.
 */
export async function verifyEntranceGateAccess(
  input: EntranceGateVerificationInput
): Promise<EntranceGateVerificationResult> {
  const supabase = getSupabaseAdmin();
  const now = new Date().toISOString();
  const deviceId = input.hardwareSerial?.trim() || input.deviceName?.trim() || 'MAIN-ENTRANCE-GATE-01';
  const zoneLabel = input.zoneOrClass?.trim() || 'Main Gate';
  const modality = input.biometricType === 'face' ? 'Face ID Scanner' : 'Biometric Scanner';
  const protocolTag = input.captureProtocol || 'Gate Controller Bridge';

  let bioRowRaw: Record<string, unknown> | null = null;
  let member: UserProfile | null = null;

  // 1. Match by hardware credential ID (aligned with 16-char hardware standard)
  if (input.credentialId && input.credentialId.trim().length >= 16) {
    const { data } = await supabase
      .from('biometric_profiles')
      .select('*')
      .eq('credential_id', input.credentialId.trim())
      .maybeSingle();
    if (data) bioRowRaw = data as Record<string, unknown>;
  }

  // 2. Match by HMAC-SHA256 hash of real hardware biometric fingerprint/face signal
  if (
    !bioRowRaw &&
    input.rawSignal &&
    isValidHardwareBiometricSignal(input.rawSignal)
  ) {
    const candidateHash = hashBiometricSignal(input.rawSignal.trim());
    const { data } = await supabase
      .from('biometric_profiles')
      .select('*')
      .eq('template_hash', candidateHash)
      .maybeSingle();
    if (data) bioRowRaw = data as Record<string, unknown>;
  }

  // 3. Fallback: direct memberId or memberCode lookup (for edge face/fingerprint terminals doing local match)
  if (bioRowRaw) {
    const bioMatch = mapBiometricRow(bioRowRaw);
    if (bioMatch.enrollmentStatus !== 'Enrolled') {
      member = await getProfileById(bioMatch.memberId);
      const reason = `Biometric credential for ${bioMatch.memberCode} is ${bioMatch.enrollmentStatus}. Access denied.`;
      const doorCommand = await dispatchDoorCommandToController(
        buildDoorControllerCommand({
          decision: 'DENY_LOCKED',
          memberCode: bioMatch.memberCode,
          deviceId,
          reason,
        })
      );

      let attendanceEntry: AttendanceLog | null = null;
      if (member) {
        const { data: attRow, error: denyAttErr } = await supabase
          .from('attendance_logs')
          .insert({
            id: `att-deny-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            member_id: member.id,
            member_name: member.name,
            member_code: member.memberCode,
            check_in_time: now,
            zone_or_class: zoneLabel,
            verified_by: `${input.operatorName} · ${protocolTag}`,
            verification_source: 'Biometric Scanner',
            device_name: deviceId,
            match_confidence: input.matchConfidence ?? 99.0,
            fee_status_at_check_in: member.feeStatus,
            access_outcome: 'Unauthorized - Biometric Suspended',
          })
          .select('*')
          .single();
        if (denyAttErr) {
          console.error('[AccessControl] Failed to log suspended biometric attempt:', denyAttErr.message);
        } else if (attRow) {
          attendanceEntry = mapAttendanceRow(attRow as Record<string, unknown>);
        }
      }

      return {
        matched: true,
        accessDecision: 'DENY_LOCKED',
        doorLocked: true,
        doorCommand,
        alertLevel: 'unauthorized',
        alertMessage: reason,
        member,
        attendanceEntry,
      };
    }

    member = await getProfileById(bioMatch.memberId);
    const { error: matchUpdErr } = await supabase
      .from('biometric_profiles')
      .update({ last_matched_at: now })
      .eq('id', bioMatch.id);
    if (matchUpdErr) {
      console.error('[AccessControl] Failed to update biometric last_matched_at:', matchUpdErr.message);
    }
    sanitizeBiometricRow(bioMatch);
  } else if (input.memberId?.trim()) {
    const rawId = input.memberId.trim();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawId);
    if (isUuid) {
      member = await getProfileById(rawId);
    } else {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('member_code', rawId.toUpperCase())
        .maybeSingle();
      if (data) member = mapProfileRow(data as Record<string, unknown>);
    }
  } else if (input.memberCode?.trim()) {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('member_code', input.memberCode.trim().toUpperCase())
      .maybeSingle();
    if (data) member = mapProfileRow(data as Record<string, unknown>);
  }

  // Unmatched biometric scan -> Deny & keep door locked
  if (!member) {
    const reason = 'Unrecognized biometric scan. No matching active member record found. Door locked.';
    const doorCommand = await dispatchDoorCommandToController(
      buildDoorControllerCommand({
        decision: 'DENY_LOCKED',
        memberCode: input.memberCode?.trim() || 'UNKNOWN',
        deviceId,
        reason,
      })
    );

    return {
      matched: false,
      accessDecision: 'DENY_LOCKED',
      doorLocked: true,
      doorCommand,
      alertLevel: 'unauthorized',
      alertMessage: reason,
      member: null,
      attendanceEntry: null,
    };
  }

  // Evaluate subscription & payment status strictly
  const evalResult = evaluateMemberGateAccess(member);
  const confidence =
    typeof input.matchConfidence === 'number'
      ? Number(Math.min(99.9, Math.max(80, input.matchConfidence)).toFixed(1))
      : 99.1;

  const doorCommand = await dispatchDoorCommandToController(
    buildDoorControllerCommand({
      decision: evalResult.decision,
      memberCode: member.memberCode,
      deviceId,
      reason: evalResult.reason,
    })
  );

  // Always log entry OR unauthorized/denied attempt in `attendance_logs`
  const { data: attRow, error: attErr } = await supabase
    .from('attendance_logs')
    .insert({
      id: `att-${evalResult.decision === 'ALLOW_UNLOCK' ? 'ok' : 'deny'}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      member_id: member.id,
      member_name: member.name,
      member_code: member.memberCode,
      check_in_time: now,
      zone_or_class: zoneLabel,
      verified_by: `${input.operatorName} · ${modality} · ${protocolTag}`,
      verification_source: 'Biometric Scanner',
      device_name: deviceId,
      match_confidence: confidence,
      fee_status_at_check_in: member.feeStatus,
      access_outcome: evalResult.accessOutcome,
    })
    .select('*')
    .single();

  if (attErr) throw new Error(attErr.message);

  return {
    matched: true,
    accessDecision: evalResult.decision,
    doorLocked: evalResult.decision !== 'ALLOW_UNLOCK',
    doorCommand,
    alertLevel: evalResult.alertLevel,
    alertMessage: evalResult.reason,
    member,
    attendanceEntry: mapAttendanceRow(attRow as Record<string, unknown>),
  };
}
