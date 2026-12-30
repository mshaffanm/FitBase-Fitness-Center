import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getSupabaseAdmin } from './supabase.ts';
import type {
  AttendanceLog,
  BiometricCaptureProtocol,
  BiometricEnrollmentStatus,
  BiometricSummary,
  BiometricTemplateFormat,
  BiometricVendor,
  FeedbackEntry,
  FeeStatus,
  GymClass,
  MemberGoal,
  MembershipTier,
  NotificationLogEntry,
  NotificationSettings,
  PasswordResetRequest,
  PaymentApprovalStatus,
  PaymentMethod,
  PaymentSubmission,
  PerformanceLog,
  TrainerPortraitKey,
  TrainerRecord,
  UserProfile,
  UserRole,
} from '../src/types.ts';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

export const TIER_FEES: Record<MembershipTier, number> = {
  'Student Package': 6000,
  'Official Package': 7000,
  '3 Months Package': 16000,
  '6 Months Package': 30000,
  '12 Months Package': 50000,
};

export const TIER_DURATION_DAYS: Record<MembershipTier, number> = {
  'Student Package': 30,
  'Official Package': 30,
  '3 Months Package': 90,
  '6 Months Package': 180,
  '12 Months Package': 365,
};

export interface StoredBiometricRow extends BiometricSummary {
  templateHash: string;
}

export function ensureUploadsDir(): void {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function addDaysIso(isoDate: string, days: number): string {
  const base = isoDate ? isoDate.slice(0, 10) : new Date().toISOString().slice(0, 10);
  const d = new Date(`${base}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) {
    const fallback = new Date();
    fallback.setUTCDate(fallback.getUTCDate() + days);
    return fallback.toISOString().slice(0, 10);
  }
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function computeDaysRemaining(endDateStr: string): number {
  const todayStr = new Date().toISOString().slice(0, 10);
  const today = new Date(`${todayStr}T00:00:00Z`).getTime();
  const end = new Date(`${(endDateStr || todayStr).slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(end)) return 0;
  return Math.round((end - today) / 86_400_000);
}

export function isMembershipExpired(user: UserProfile): boolean {
  if (user.role === 'admin' || user.role === 'reception') {
    return false;
  }
  if (user.membershipActive === false) {
    return true;
  }
  if (!user.subscriptionEndDate) {
    return false;
  }
  return computeDaysRemaining(user.subscriptionEndDate) < 0;
}

let cachedLocalBioSalt: string | null = null;
const LOCAL_SALT_FILE = path.resolve(process.cwd(), '.biometric_salt');

export function getBiometricSalt(): string {
  const envSalt = (process.env.BIOMETRIC_SALT || '').trim();
  if (envSalt) return envSalt;

  if (cachedLocalBioSalt) return cachedLocalBioSalt;

  try {
    if (fs.existsSync(LOCAL_SALT_FILE)) {
      const existing = fs.readFileSync(LOCAL_SALT_FILE, 'utf8').trim();
      if (existing.length >= 32) {
        cachedLocalBioSalt = existing;
        return existing;
      }
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(LOCAL_SALT_FILE, generated, { mode: 0o600 });
    cachedLocalBioSalt = generated;
    return generated;
  } catch {
    const fallback = crypto.randomBytes(32).toString('hex');
    cachedLocalBioSalt = fallback;
    return fallback;
  }
}

export function hashBiometricSignal(rawSignal: string): string {
  return crypto.createHmac('sha256', getBiometricSalt()).update(rawSignal.trim()).digest('hex');
}

export function isValidHardwareBiometricSignal(
  rawSignal?: string,
  credentialId?: string
): boolean {
  const candidate = (rawSignal || '').trim();
  const cred = (credentialId || '').trim();
  if (candidate.length >= 16) {
    if (/^(sim|mock|demo|fake|test)/i.test(candidate)) return false;
    return true;
  }
  if (cred.length >= 16) {
    return true;
  }
  return false;
}

export function mapProfileRow(row: Record<string, unknown>): UserProfile {
  const tier = (String(row.membership_tier || 'Official Package') as MembershipTier);
  const baseFee = Number(row.base_monthly_fee_pkr ?? TIER_FEES[tier] ?? 7000);
  const discountPkr = Number(row.discount_pkr ?? 0);
  const monthlyFeePkr = Number(row.monthly_fee_pkr ?? Math.max(0, baseFee - discountPkr));

  return {
    id: String(row.id),
    memberCode: String(row.member_code || ''),
    name: String(row.name || 'Member'),
    email: String(row.email || ''),
    phone: String(row.phone || ''),
    role: (String(row.role || 'member') as UserRole),
    membershipTier: tier,
    baseMonthlyFeePkr: baseFee,
    discountPkr,
    discountReason: row.discount_reason ? String(row.discount_reason) : undefined,
    monthlyFeePkr,
    feeStatus: (String(row.fee_status || 'Overdue') as FeeStatus),
    feePaidThrough: String(row.fee_paid_through || 'Unpaid'),
    subscriptionEndDate: String(row.subscription_end_date || addDaysIso(String(row.join_date || ''), 30)),
    lastReminderSentAt: row.last_reminder_sent_at ? String(row.last_reminder_sent_at) : undefined,
    joinDate: String(row.join_date || new Date().toISOString().slice(0, 10)),
    assignedTrainerId: row.assigned_trainer_id ? String(row.assigned_trainer_id) : undefined,
    emergencyContact: row.emergency_contact ? String(row.emergency_contact) : undefined,
    cnicLast4: row.cnic_last4 ? String(row.cnic_last4) : undefined,
    membershipActive: row.membership_active !== false,
    biometricStatus: (String(row.biometric_status || 'Not Enrolled') as BiometricEnrollmentStatus),
    biometricFingerLabel: row.biometric_finger_label ? String(row.biometric_finger_label) : undefined,
    staffNotes: row.staff_notes ? String(row.staff_notes) : undefined,
  };
}

export function mapTrainerRow(row: Record<string, unknown>): TrainerRecord {
  return {
    id: String(row.id),
    name: String(row.name || ''),
    specialty: String(row.specialty || ''),
    certifications: String(row.certifications || ''),
    experienceYears: Number(row.experience_years ?? 1),
    portraitKey: (String(row.portrait_key || 'default') as TrainerPortraitKey),
    portraitUrl: row.portrait_url ? String(row.portrait_url) : null,
    activeClients: Number(row.active_clients ?? 0),
    sessionsThisMonth: Number(row.sessions_this_month ?? 0),
    attendanceCompletionRate: Number(row.attendance_completion_rate ?? 100),
    clientRetentionRate: Number(row.client_retention_rate ?? 100),
    rating: Number(row.rating ?? 5.0),
    bio: String(row.bio || ''),
    adminReviewNote: String(row.admin_review_note || ''),
    lastEvaluatedAt: String(row.last_evaluated_at || new Date().toISOString().slice(0, 10)),
  };
}

export function mapClassRow(row: Record<string, unknown>): GymClass {
  const booked = Array.isArray(row.booked_member_ids)
    ? row.booked_member_ids.map((x) => String(x))
    : [];

  return {
    id: String(row.id),
    title: String(row.title || ''),
    discipline: (String(row.discipline || 'Strength') as GymClass['discipline']),
    dayOfWeek: (String(row.day_of_week || 'Mon') as GymClass['dayOfWeek']),
    startTime: String(row.start_time || ''),
    durationMin: Number(row.duration_min ?? 45),
    trainerId: String(row.trainer_id || ''),
    trainerName: String(row.trainer_name || ''),
    zone: String(row.zone || ''),
    intensity: (String(row.intensity || 'Moderate') as GymClass['intensity']),
    capacity: Number(row.capacity ?? 15),
    bookedMemberIds: booked,
    audience: row.audience ? (String(row.audience) as GymClass['audience']) : undefined,
    slotLabel: row.slot_label ? String(row.slot_label) : undefined,
  };
}

export function mapBiometricRow(row: Record<string, unknown>): StoredBiometricRow {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    memberCode: String(row.member_code || ''),
    sensorVendor: (String(row.sensor_vendor || 'ZKTeco SLK20R') as BiometricVendor),
    fingerLabel: (String(row.finger_label || 'Right Index') as BiometricSummary['fingerLabel']),
    enrollmentStatus: (String(row.enrollment_status || 'Enrolled') as BiometricEnrollmentStatus),
    qualityScore: Number(row.quality_score ?? 95),
    enrolledAt: String(row.enrolled_at || new Date().toISOString()),
    enrolledBy: String(row.enrolled_by || 'Reception'),
    lastMatchedAt: row.last_matched_at ? String(row.last_matched_at) : undefined,
    hardwareSerial: row.hardware_serial ? String(row.hardware_serial) : undefined,
    captureProtocol: row.capture_protocol
      ? (String(row.capture_protocol) as BiometricCaptureProtocol)
      : undefined,
    templateFormat: row.template_format
      ? (String(row.template_format) as BiometricTemplateFormat)
      : undefined,
    credentialId: row.credential_id ? String(row.credential_id) : undefined,
    templateHash: String(row.template_hash || ''),
  };
}

export function sanitizeBiometricRow(row: StoredBiometricRow): BiometricSummary {
  const { templateHash: _omit, ...safe } = row;
  return safe;
}

export function mapPerformanceRow(row: Record<string, unknown>): PerformanceLog {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    date: String(row.date || ''),
    metric: String(row.metric || ''),
    category: (String(row.category || 'Strength Lift') as PerformanceLog['category']),
    value: Number(row.value ?? 0),
    unit: String(row.unit || ''),
    notes: row.notes ? String(row.notes) : '',
  };
}

export function mapGoalRow(row: Record<string, unknown>): MemberGoal {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    title: String(row.title || ''),
    metric: String(row.metric || ''),
    startValue: Number(row.start_value ?? 0),
    currentValue: Number(row.current_value ?? 0),
    targetValue: Number(row.target_value ?? 0),
    unit: String(row.unit || ''),
    deadline: String(row.deadline || ''),
    status: (String(row.status || 'Active') as MemberGoal['status']),
  };
}

export function mapAttendanceRow(row: Record<string, unknown>): AttendanceLog {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    memberName: String(row.member_name || ''),
    memberCode: String(row.member_code || ''),
    checkInTime: String(row.check_in_time || new Date().toISOString()),
    zoneOrClass: String(row.zone_or_class || 'Main Gym Floor'),
    verifiedBy: String(row.verified_by || ''),
    verificationSource: row.verification_source
      ? (String(row.verification_source) as AttendanceLog['verificationSource'])
      : undefined,
    deviceName: row.device_name ? String(row.device_name) : undefined,
    matchConfidence: row.match_confidence != null ? Number(row.match_confidence) : undefined,
    feeStatusAtCheckIn: row.fee_status_at_check_in
      ? (String(row.fee_status_at_check_in) as FeeStatus)
      : undefined,
    accessOutcome: row.access_outcome
      ? (String(row.access_outcome) as AttendanceLog['accessOutcome'])
      : undefined,
  };
}

export function mapPaymentRow(row: Record<string, unknown>): PaymentSubmission {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    memberName: String(row.member_name || ''),
    memberCode: String(row.member_code || ''),
    membershipTier: (String(row.membership_tier || 'Official Package') as MembershipTier),
    billingMonth: String(row.billing_month || ''),
    amountPkr: Number(row.amount_pkr ?? 0),
    method: (String(row.method || 'Cash') as PaymentMethod),
    transactionRef: String(row.transaction_ref || ''),
    receiptUrl: row.receipt_url ? String(row.receipt_url) : null,
    receiptFileName: row.receipt_file_name ? String(row.receipt_file_name) : null,
    notes: String(row.notes || ''),
    status: (String(row.status || 'Pending') as PaymentApprovalStatus),
    submittedAt: String(row.submitted_at || new Date().toISOString()),
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : undefined,
    reviewedBy: row.reviewed_by ? String(row.reviewed_by) : undefined,
    adminRemark: row.admin_remark ? String(row.admin_remark) : undefined,
  };
}

export function mapFeedbackRow(row: Record<string, unknown>): FeedbackEntry {
  return {
    id: String(row.id),
    memberId: row.member_id ? String(row.member_id) : null,
    authorName: String(row.author_name || ''),
    authorEmail: String(row.author_email || ''),
    category: (String(row.category || 'Facility') as FeedbackEntry['category']),
    trainerId: row.trainer_id ? String(row.trainer_id) : undefined,
    rating: Number(row.rating ?? 5),
    message: String(row.message || ''),
    status: (String(row.status || 'Open') as FeedbackEntry['status']),
    adminReply: row.admin_reply ? String(row.admin_reply) : undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export function mapNotificationLogRow(row: Record<string, unknown>): NotificationLogEntry {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    memberName: String(row.member_name || ''),
    memberCode: String(row.member_code || ''),
    phone: String(row.phone || ''),
    channel: (String(row.channel || 'WhatsApp') as NotificationLogEntry['channel']),
    provider: (String(row.provider || 'WhatsApp Dispatch Queue') as NotificationLogEntry['provider']),
    daysRemaining: Number(row.days_remaining ?? 0),
    subscriptionEndDate: String(row.subscription_end_date || ''),
    messagePreview: String(row.message_preview || ''),
    deliveryStatus: (String(row.delivery_status || 'Queued (Configure API Token)') as NotificationLogEntry['deliveryStatus']),
    providerMessageId: row.provider_message_id ? String(row.provider_message_id) : undefined,
    whatsappDeepLink: row.whatsapp_deep_link ? String(row.whatsapp_deep_link) : undefined,
    dispatchedAt: String(row.dispatched_at || new Date().toISOString()),
    triggerType: (String(row.trigger_type || 'Manual Run') as NotificationLogEntry['triggerType']),
  };
}

export function mapNotificationSettingsRow(row: Record<string, unknown>): NotificationSettings {
  return {
    reminderDaysBefore: Number(row.reminder_days_before ?? 5),
    dailyCronTime: String(row.daily_cron_time || '08:00'),
    whatsappEnabled: row.whatsapp_enabled !== false,
    lastSweepAt: row.last_sweep_at ? String(row.last_sweep_at) : null,
    lastSweepMatchedCount: Number(row.last_sweep_matched_count ?? 0),
  };
}

export function mapPasswordResetRow(row: Record<string, unknown>): PasswordResetRequest {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    memberCode: String(row.member_code || ''),
    memberName: String(row.member_name || ''),
    email: String(row.email || ''),
    phoneProvided: String(row.phone_provided || ''),
    registeredPhone: String(row.registered_phone || ''),
    note: row.note ? String(row.note) : undefined,
    status: (String(row.status || 'Pending') as PasswordResetRequest['status']),
    triggerSource: (String(row.trigger_source || 'Member Forgot Password') as PasswordResetRequest['triggerSource']),
    requestedAt: String(row.requested_at || new Date().toISOString()),
    resolvedAt: row.resolved_at ? String(row.resolved_at) : undefined,
    resolvedBy: row.resolved_by ? String(row.resolved_by) : undefined,
    resolutionNote: row.resolution_note ? String(row.resolution_note) : undefined,
  };
}

export async function getProfileById(id: string): Promise<UserProfile | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error || !data) return null;
  return mapProfileRow(data as Record<string, unknown>);
}

export async function getMemberProfiles(): Promise<UserProfile[]> {
  const supabase = getSupabaseAdmin();
  const allRows: Array<Record<string, unknown>> = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'member')
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error(error.message);
    }

    const batch = (data || []) as Array<Record<string, unknown>>;
    allRows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return allRows.map(mapProfileRow);
}

export async function getTrainers(): Promise<TrainerRecord[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('trainers')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }
  return (data || []).map((r) => mapTrainerRow(r as Record<string, unknown>));
}

export async function getGymClasses(): Promise<GymClass[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('gym_classes')
    .select('*')
    .order('day_of_week', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }
  return (data || []).map((r) => mapClassRow(r as Record<string, unknown>));
}

export async function getNotificationSettings(): Promise<NotificationSettings> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('notification_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (error || !data) {
    return {
      reminderDaysBefore: 5,
      dailyCronTime: '08:00',
      whatsappEnabled: true,
      lastSweepAt: null,
      lastSweepMatchedCount: 0,
    };
  }
  return mapNotificationSettingsRow(data as Record<string, unknown>);
}
