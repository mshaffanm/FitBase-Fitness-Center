// server.ts
import "dotenv/config";
import express from "express";
import path3 from "node:path";
import crypto4 from "node:crypto";
import multer from "multer";
import { EventEmitter } from "node:events";

// server/aiConcierge.ts
import { GoogleGenAI } from "@google/genai";
var DEFAULT_MODEL = "gemini-helium";
function buildSystemInstruction(trainers, classes) {
  const trainerLines = trainers.length > 0 ? trainers.map((t) => `- ${t.name} (${t.specialty}, ${t.experienceYears} yrs exp, ${t.rating}/5)`).join("\n") : "- Certified FitBase coaching staff available on the floor daily.";
  const classLines = classes.length > 0 ? classes.slice(0, 12).map(
    (c) => `- ${c.dayOfWeek} ${c.startTime}: ${c.title} (${c.discipline}${c.audience ? `, ${c.audience}` : ""}) with ${c.trainerName}`
  ).join("\n") : "- Two daily free Ladies-Only fitness classes included in every package (11:30 AM and 3:00 PM).";
  return `You are the FitBase AI Concierge for FitBase Fitness Center in Faisalabad, Pakistan.
Reply concisely, warmly, and clearly in English using short paragraphs or bullet points. Do not invent facts outside the official info below.

Official Facility Details:
- Name: FitBase Fitness Center (Gym Owner: TAMHEED)
- Location: Near Marhaba Mart, Green Avenue, East Canal Road, Faisalabad
- Contact / WhatsApp: 0312-8330203 | Alternate: 0319-7663203
- Instagram: @fitbasefitnesscenter | Website: www.fitbasegym.pk
- Environment: Fully air-conditioned floor, executive changing rooms & lockers, free weights, selectorized strength machines, cable towers, StairMaster cardio deck, boxing heavy bag & conditioning turf.

Official Summer Timings:
- Morning Co Timing: 06:00 AM \u2013 10:00 AM
- Ladies Only Timing: 10:00 AM \u2013 04:30 PM
- Evening Co Timing: 05:00 PM \u2013 12:00 AM
- Weekly Closed Day: FRIDAY IS OFF (no classes, gym closed).

Weekly Female Fitness Classes (Free inside every package):
- Slot 1: 11:30 AM \u2013 12:00 PM | Slot 2: 03:00 PM \u2013 03:30 PM
- Monday: Upper Body Workout
- Tuesday: Lower Body Workout
- Wednesday: Full Body Workout (With Weights)
- Thursday: Yoga Class
- Friday: Off Day
- Saturday: Stick / Stepper Class
- Sunday: No Class

Official Membership Packages (All Facilities Included):
- Student Package (valid Student ID required): PKR 6,000 / month
- Official Package (standard monthly): PKR 7,000 / month
- 3 Months Package: PKR 16,000 total (Save PKR 5,000)
- 6 Months Package (Best Value): PKR 30,000 total (Save PKR 12,000)
- 12 Months Package (Best Deal): PKR 50,000 total (Save PKR 34,000, ~PKR 4,167/mo)

Payment & Verification:
- JazzCash: 0312-8330203 (TAMHEED \xB7 FitBase Fitness)
- EasyPaisa: 0319-7663203 (FitBase Fitness Center)
- Meezan Bank IBAN / Raast: PK36MEZN0002140104829103
- Front Desk Cash: Issued directly at reception with receipt number.
- Members upload payment screenshot/PDF + TID inside the Member Portal for Admin/Reception verification.

Biometric Check-In & Portals:
- Members sign in via Email/Password or Google Sign-In in the Member Portal to track lifts, goals, attendance, classes, and fee slips.
- Reception uses physical biometric scanners (ZKTeco / SecuGen / DigitalPersona / WebAuthn) for instant floor entry and fee status checks.
- Forgot password requests go directly to the Reception Desk queue so staff can issue a temporary password in person or via WhatsApp.

Live Coaching Roster:
${trainerLines}

Live Group Timetable:
${classLines}`;
}
async function askFitBaseConcierge(params) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey || /your_gemini|MY_GEMINI/i.test(apiKey)) {
    throw new Error(
      "GEMINI_API_KEY is not configured yet. Add your Gemini API key in Settings > Secrets to enable the FitBase AI Concierge."
    );
  }
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } }
  });
  const historySnippet = (params.history || []).slice(-8).map((turn) => `${turn.role === "user" ? "User" : "Concierge"}: ${turn.text.trim()}`).join("\n");
  const input = historySnippet ? `Previous conversation:
${historySnippet}

User: ${params.message.trim()}` : params.message.trim();
  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    system_instruction: buildSystemInstruction(params.trainers, params.classes),
    input,
    store: false
  });
  if (interaction.output_text?.trim()) {
    return interaction.output_text.trim();
  }
  return "I could not generate a response right now. Please contact FitBase Reception directly at 0312-8330203.";
}

// server/baileysWhatsApp.ts
import crypto2 from "node:crypto";
import fs2 from "node:fs";
import path2 from "node:path";
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState
} from "@whiskeysockets/baileys";
import pino from "pino";
import QRCode from "qrcode";

// server/supabase.ts
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
var SupabaseConfigError = class extends Error {
  constructor(message = "Supabase is not configured. Set SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in environment variables.") {
    super(message);
    this.name = "SupabaseConfigError";
  }
};
var cachedAdmin = null;
var cachedAnon = null;
function readEnv(name) {
  return (process.env[name] || "").trim().replace(/^['"]|['"]$/g, "");
}
function resolveSupabaseUrl() {
  return readEnv("SUPABASE_URL") || readEnv("VITE_SUPABASE_URL");
}
function resolveAnonKey() {
  return readEnv("SUPABASE_ANON_KEY") || readEnv("VITE_SUPABASE_ANON_KEY");
}
function resolveServiceRoleKey() {
  return readEnv("SUPABASE_SERVICE_ROLE_KEY");
}
function isSupabaseConfigured() {
  const url = resolveSupabaseUrl();
  const serviceKey = resolveServiceRoleKey();
  const anonKey = resolveAnonKey();
  return Boolean(
    url && /^https?:\/\//.test(url) && serviceKey && anonKey && !url.includes("your-project.supabase.co")
  );
}
function getSupabasePublicConfig() {
  const url = resolveSupabaseUrl();
  const anonKey = resolveAnonKey();
  if (!url || !anonKey || url.includes("your-project.supabase.co")) {
    return { supabaseUrl: null, supabaseAnonKey: null };
  }
  return { supabaseUrl: url, supabaseAnonKey: anonKey };
}
function getSupabaseAdmin() {
  if (!isSupabaseConfigured()) {
    throw new SupabaseConfigError();
  }
  if (!cachedAdmin) {
    cachedAdmin = createClient(resolveSupabaseUrl(), resolveServiceRoleKey(), {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  }
  return cachedAdmin;
}
function getSupabaseAnon() {
  const url = resolveSupabaseUrl();
  const anonKey = resolveAnonKey();
  if (!url || !anonKey || url.includes("your-project.supabase.co")) {
    throw new SupabaseConfigError();
  }
  if (!cachedAnon) {
    cachedAnon = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  }
  return cachedAnon;
}

// server/store.ts
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
var UPLOADS_DIR = path.resolve(process.cwd(), "uploads");
var TIER_FEES = {
  "Student Package": 6e3,
  "Official Package": 7e3,
  "3 Months Package": 16e3,
  "6 Months Package": 3e4,
  "12 Months Package": 5e4
};
function addDaysIso(isoDate, days) {
  const base = isoDate ? isoDate.slice(0, 10) : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const d = /* @__PURE__ */ new Date(`${base}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) {
    const fallback = /* @__PURE__ */ new Date();
    fallback.setUTCDate(fallback.getUTCDate() + days);
    return fallback.toISOString().slice(0, 10);
  }
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function computeDaysRemaining(endDateStr) {
  const todayStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const today = (/* @__PURE__ */ new Date(`${todayStr}T00:00:00Z`)).getTime();
  const end = (/* @__PURE__ */ new Date(`${(endDateStr || todayStr).slice(0, 10)}T00:00:00Z`)).getTime();
  if (Number.isNaN(end)) return 0;
  return Math.round((end - today) / 864e5);
}
function isMembershipExpired(user) {
  if (user.role === "admin" || user.role === "reception") {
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
var cachedLocalBioSalt = null;
var LOCAL_SALT_FILE = path.resolve(process.cwd(), ".biometric_salt");
function getBiometricSalt() {
  const envSalt = (process.env.BIOMETRIC_SALT || "").trim();
  if (envSalt) return envSalt;
  if (cachedLocalBioSalt) return cachedLocalBioSalt;
  try {
    if (fs.existsSync(LOCAL_SALT_FILE)) {
      const existing = fs.readFileSync(LOCAL_SALT_FILE, "utf8").trim();
      if (existing.length >= 32) {
        cachedLocalBioSalt = existing;
        return existing;
      }
    }
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(LOCAL_SALT_FILE, generated, { mode: 384 });
    cachedLocalBioSalt = generated;
    return generated;
  } catch {
    const fallback = crypto.randomBytes(32).toString("hex");
    cachedLocalBioSalt = fallback;
    return fallback;
  }
}
function hashBiometricSignal(rawSignal) {
  return crypto.createHmac("sha256", getBiometricSalt()).update(rawSignal.trim()).digest("hex");
}
function isValidHardwareBiometricSignal(rawSignal, credentialId) {
  const candidate = (rawSignal || "").trim();
  const cred = (credentialId || "").trim();
  if (candidate.length >= 16) {
    if (/^(sim|mock|demo|fake|test)/i.test(candidate)) return false;
    return true;
  }
  if (cred.length >= 16) {
    return true;
  }
  return false;
}
function mapProfileRow(row) {
  const tier = String(row.membership_tier || "Official Package");
  const baseFee = Number(row.base_monthly_fee_pkr ?? TIER_FEES[tier] ?? 7e3);
  const discountPkr = Number(row.discount_pkr ?? 0);
  const monthlyFeePkr = Number(row.monthly_fee_pkr ?? Math.max(0, baseFee - discountPkr));
  return {
    id: String(row.id),
    memberCode: String(row.member_code || ""),
    name: String(row.name || "Member"),
    email: String(row.email || ""),
    phone: String(row.phone || ""),
    role: String(row.role || "member"),
    membershipTier: tier,
    baseMonthlyFeePkr: baseFee,
    discountPkr,
    discountReason: row.discount_reason ? String(row.discount_reason) : void 0,
    monthlyFeePkr,
    feeStatus: String(row.fee_status || "Overdue"),
    feePaidThrough: String(row.fee_paid_through || "Unpaid"),
    subscriptionEndDate: String(row.subscription_end_date || addDaysIso(String(row.join_date || ""), 30)),
    lastReminderSentAt: row.last_reminder_sent_at ? String(row.last_reminder_sent_at) : void 0,
    joinDate: String(row.join_date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)),
    assignedTrainerId: row.assigned_trainer_id ? String(row.assigned_trainer_id) : void 0,
    emergencyContact: row.emergency_contact ? String(row.emergency_contact) : void 0,
    cnicLast4: row.cnic_last4 ? String(row.cnic_last4) : void 0,
    membershipActive: row.membership_active !== false,
    biometricStatus: String(row.biometric_status || "Not Enrolled"),
    biometricFingerLabel: row.biometric_finger_label ? String(row.biometric_finger_label) : void 0,
    staffNotes: row.staff_notes ? String(row.staff_notes) : void 0
  };
}
function mapTrainerRow(row) {
  return {
    id: String(row.id),
    name: String(row.name || ""),
    specialty: String(row.specialty || ""),
    certifications: String(row.certifications || ""),
    experienceYears: Number(row.experience_years ?? 1),
    portraitKey: String(row.portrait_key || "default"),
    portraitUrl: row.portrait_url ? String(row.portrait_url) : null,
    activeClients: Number(row.active_clients ?? 0),
    sessionsThisMonth: Number(row.sessions_this_month ?? 0),
    attendanceCompletionRate: Number(row.attendance_completion_rate ?? 100),
    clientRetentionRate: Number(row.client_retention_rate ?? 100),
    rating: Number(row.rating ?? 5),
    bio: String(row.bio || ""),
    adminReviewNote: String(row.admin_review_note || ""),
    lastEvaluatedAt: String(row.last_evaluated_at || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10))
  };
}
function mapClassRow(row) {
  const booked = Array.isArray(row.booked_member_ids) ? row.booked_member_ids.map((x) => String(x)) : [];
  return {
    id: String(row.id),
    title: String(row.title || ""),
    discipline: String(row.discipline || "Strength"),
    dayOfWeek: String(row.day_of_week || "Mon"),
    startTime: String(row.start_time || ""),
    durationMin: Number(row.duration_min ?? 45),
    trainerId: String(row.trainer_id || ""),
    trainerName: String(row.trainer_name || ""),
    zone: String(row.zone || ""),
    intensity: String(row.intensity || "Moderate"),
    capacity: Number(row.capacity ?? 15),
    bookedMemberIds: booked,
    audience: row.audience ? String(row.audience) : void 0,
    slotLabel: row.slot_label ? String(row.slot_label) : void 0
  };
}
function mapBiometricRow(row) {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    memberCode: String(row.member_code || ""),
    sensorVendor: String(row.sensor_vendor || "ZKTeco SLK20R"),
    fingerLabel: String(row.finger_label || "Right Index"),
    enrollmentStatus: String(row.enrollment_status || "Enrolled"),
    qualityScore: Number(row.quality_score ?? 95),
    enrolledAt: String(row.enrolled_at || (/* @__PURE__ */ new Date()).toISOString()),
    enrolledBy: String(row.enrolled_by || "Reception"),
    lastMatchedAt: row.last_matched_at ? String(row.last_matched_at) : void 0,
    hardwareSerial: row.hardware_serial ? String(row.hardware_serial) : void 0,
    captureProtocol: row.capture_protocol ? String(row.capture_protocol) : void 0,
    templateFormat: row.template_format ? String(row.template_format) : void 0,
    credentialId: row.credential_id ? String(row.credential_id) : void 0,
    templateHash: String(row.template_hash || "")
  };
}
function sanitizeBiometricRow(row) {
  const { templateHash: _omit, ...safe } = row;
  return safe;
}
function mapPerformanceRow(row) {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    date: String(row.date || ""),
    metric: String(row.metric || ""),
    category: String(row.category || "Strength Lift"),
    value: Number(row.value ?? 0),
    unit: String(row.unit || ""),
    notes: row.notes ? String(row.notes) : ""
  };
}
function mapGoalRow(row) {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    title: String(row.title || ""),
    metric: String(row.metric || ""),
    startValue: Number(row.start_value ?? 0),
    currentValue: Number(row.current_value ?? 0),
    targetValue: Number(row.target_value ?? 0),
    unit: String(row.unit || ""),
    deadline: String(row.deadline || ""),
    status: String(row.status || "Active")
  };
}
function mapAttendanceRow(row) {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    memberName: String(row.member_name || ""),
    memberCode: String(row.member_code || ""),
    checkInTime: String(row.check_in_time || (/* @__PURE__ */ new Date()).toISOString()),
    zoneOrClass: String(row.zone_or_class || "Main Gym Floor"),
    verifiedBy: String(row.verified_by || ""),
    verificationSource: row.verification_source ? String(row.verification_source) : void 0,
    deviceName: row.device_name ? String(row.device_name) : void 0,
    matchConfidence: row.match_confidence != null ? Number(row.match_confidence) : void 0,
    feeStatusAtCheckIn: row.fee_status_at_check_in ? String(row.fee_status_at_check_in) : void 0,
    accessOutcome: row.access_outcome ? String(row.access_outcome) : void 0
  };
}
function mapPaymentRow(row) {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    memberName: String(row.member_name || ""),
    memberCode: String(row.member_code || ""),
    membershipTier: String(row.membership_tier || "Official Package"),
    billingMonth: String(row.billing_month || ""),
    amountPkr: Number(row.amount_pkr ?? 0),
    method: String(row.method || "Cash"),
    transactionRef: String(row.transaction_ref || ""),
    receiptUrl: row.receipt_url ? String(row.receipt_url) : null,
    receiptFileName: row.receipt_file_name ? String(row.receipt_file_name) : null,
    notes: String(row.notes || ""),
    status: String(row.status || "Pending"),
    submittedAt: String(row.submitted_at || (/* @__PURE__ */ new Date()).toISOString()),
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : void 0,
    reviewedBy: row.reviewed_by ? String(row.reviewed_by) : void 0,
    adminRemark: row.admin_remark ? String(row.admin_remark) : void 0
  };
}
function mapFeedbackRow(row) {
  return {
    id: String(row.id),
    memberId: row.member_id ? String(row.member_id) : null,
    authorName: String(row.author_name || ""),
    authorEmail: String(row.author_email || ""),
    category: String(row.category || "Facility"),
    trainerId: row.trainer_id ? String(row.trainer_id) : void 0,
    rating: Number(row.rating ?? 5),
    message: String(row.message || ""),
    status: String(row.status || "Open"),
    adminReply: row.admin_reply ? String(row.admin_reply) : void 0,
    createdAt: String(row.created_at || (/* @__PURE__ */ new Date()).toISOString()),
    updatedAt: String(row.updated_at || (/* @__PURE__ */ new Date()).toISOString())
  };
}
function mapNotificationLogRow(row) {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    memberName: String(row.member_name || ""),
    memberCode: String(row.member_code || ""),
    phone: String(row.phone || ""),
    channel: String(row.channel || "WhatsApp"),
    provider: String(row.provider || "WhatsApp Dispatch Queue"),
    daysRemaining: Number(row.days_remaining ?? 0),
    subscriptionEndDate: String(row.subscription_end_date || ""),
    messagePreview: String(row.message_preview || ""),
    deliveryStatus: String(row.delivery_status || "Queued (Configure API Token)"),
    providerMessageId: row.provider_message_id ? String(row.provider_message_id) : void 0,
    whatsappDeepLink: row.whatsapp_deep_link ? String(row.whatsapp_deep_link) : void 0,
    dispatchedAt: String(row.dispatched_at || (/* @__PURE__ */ new Date()).toISOString()),
    triggerType: String(row.trigger_type || "Manual Run")
  };
}
function mapNotificationSettingsRow(row) {
  return {
    reminderDaysBefore: Number(row.reminder_days_before ?? 5),
    dailyCronTime: String(row.daily_cron_time || "08:00"),
    whatsappEnabled: row.whatsapp_enabled !== false,
    lastSweepAt: row.last_sweep_at ? String(row.last_sweep_at) : null,
    lastSweepMatchedCount: Number(row.last_sweep_matched_count ?? 0)
  };
}
function mapPasswordResetRow(row) {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    memberCode: String(row.member_code || ""),
    memberName: String(row.member_name || ""),
    email: String(row.email || ""),
    phoneProvided: String(row.phone_provided || ""),
    registeredPhone: String(row.registered_phone || ""),
    note: row.note ? String(row.note) : void 0,
    status: String(row.status || "Pending"),
    triggerSource: String(row.trigger_source || "Member Forgot Password"),
    requestedAt: String(row.requested_at || (/* @__PURE__ */ new Date()).toISOString()),
    resolvedAt: row.resolved_at ? String(row.resolved_at) : void 0,
    resolvedBy: row.resolved_by ? String(row.resolved_by) : void 0,
    resolutionNote: row.resolution_note ? String(row.resolution_note) : void 0
  };
}
async function getProfileById(id) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (error || !data) return null;
  return mapProfileRow(data);
}
async function getMemberProfiles() {
  const supabase = getSupabaseAdmin();
  const allRows = [];
  const pageSize = 1e3;
  let from = 0;
  while (true) {
    const { data, error } = await supabase.from("profiles").select("*").eq("role", "member").order("created_at", { ascending: false }).range(from, from + pageSize - 1);
    if (error) {
      throw new Error(error.message);
    }
    const batch = data || [];
    allRows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }
  return allRows.map(mapProfileRow);
}
async function getTrainers() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("trainers").select("*").order("created_at", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }
  return (data || []).map((r) => mapTrainerRow(r));
}
async function getGymClasses() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("gym_classes").select("*").order("day_of_week", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }
  return (data || []).map((r) => mapClassRow(r));
}
async function getNotificationSettings() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("notification_settings").select("*").eq("id", 1).maybeSingle();
  if (error || !data) {
    return {
      reminderDaysBefore: 5,
      dailyCronTime: "08:00",
      whatsappEnabled: true,
      lastSweepAt: null,
      lastSweepMatchedCount: 0
    };
  }
  return mapNotificationSettingsRow(data);
}

// server/baileysWhatsApp.ts
var DEFAULT_AUTH_DIR = path2.resolve(process.cwd(), process.env.BAILEYS_AUTH_DIR || ".baileys_auth");
var logger = pino({ level: "silent" });
var activeSocket = null;
var connectingPromise = null;
var connectionState = "disconnected";
var connectedPhone = null;
var qrDataUrl = null;
var lastConnectedAt = null;
var lastError = null;
var manualDisconnect = false;
var reconnectTimer = null;
function normalizeWhatsAppDigits(rawPhone) {
  const digits = (rawPhone || "").replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0") && digits.length >= 10) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("3")) return `92${digits}`;
  return digits;
}
function toWhatsAppJid(rawPhone) {
  const digits = normalizeWhatsAppDigits(rawPhone);
  if (!digits || digits.length < 10 || digits.length > 15) return null;
  return `${digits}@s.whatsapp.net`;
}
function hasSavedBaileysSession() {
  try {
    return fs2.existsSync(path2.join(DEFAULT_AUTH_DIR, "creds.json"));
  } catch {
    return false;
  }
}
function getIsoDateDaysFromToday(daysAhead) {
  const d = /* @__PURE__ */ new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}
function getBaileysStatus() {
  return {
    state: connectionState,
    connectedPhone,
    qrDataUrl,
    lastConnectedAt,
    lastError
  };
}
function isBaileysConnected() {
  return connectionState === "connected" && activeSocket !== null;
}
function getDisconnectStatusCode(err) {
  if (!err || typeof err !== "object") return void 0;
  const output = err.output;
  return typeof output?.statusCode === "number" ? output.statusCode : void 0;
}
async function connectBaileys() {
  if (activeSocket && (connectionState === "connected" || connectionState === "connecting" || connectionState === "qr")) {
    return getBaileysStatus();
  }
  if (connectingPromise) {
    return connectingPromise;
  }
  manualDisconnect = false;
  connectionState = "connecting";
  lastError = null;
  qrDataUrl = null;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  connectingPromise = (async () => {
    try {
      fs2.mkdirSync(DEFAULT_AUTH_DIR, { recursive: true, mode: 448 });
      const { state, saveCreds } = await useMultiFileAuthState(DEFAULT_AUTH_DIR);
      let version;
      try {
        const latest = await fetchLatestBaileysVersion();
        version = latest.version;
      } catch {
        version = void 0;
      }
      if (manualDisconnect) {
        connectionState = "disconnected";
        return getBaileysStatus();
      }
      const sock = makeWASocket({
        auth: state,
        logger,
        version,
        browser: ["FitBase Fitness Center", "Server", "1.0.0"],
        syncFullHistory: false,
        markOnlineOnConnect: false
      });
      activeSocket = sock;
      sock.ev.on("creds.update", () => {
        saveCreds().catch((err) => {
          console.error("[Baileys] Failed to persist credentials:", err instanceof Error ? err.message : err);
        });
      });
      sock.ev.on("connection.update", (update) => {
        if (activeSocket !== sock) return;
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
          connectionState = "qr";
          void QRCode.toDataURL(qr, { width: 280, margin: 1 }).then((url) => {
            if (activeSocket === sock && connectionState === "qr") {
              qrDataUrl = url;
            }
          }).catch((qrErr) => {
            console.error(
              "[Baileys] Failed to render QR data URL:",
              qrErr instanceof Error ? qrErr.message : qrErr
            );
            if (activeSocket === sock) {
              qrDataUrl = null;
            }
          });
        }
        if (connection === "open") {
          connectionState = "connected";
          qrDataUrl = null;
          lastError = null;
          lastConnectedAt = (/* @__PURE__ */ new Date()).toISOString();
          const meId = sock.user?.id || "";
          connectedPhone = meId ? meId.split(":")[0].split("@")[0] : null;
        }
        if (connection === "close") {
          const statusCode = getDisconnectStatusCode(lastDisconnect?.error);
          const loggedOut = statusCode === DisconnectReason.loggedOut;
          const restartRequired = statusCode === DisconnectReason.restartRequired;
          const connectionReplaced = statusCode === DisconnectReason.connectionReplaced;
          activeSocket = null;
          connectedPhone = null;
          if (loggedOut) {
            connectionState = "disconnected";
            qrDataUrl = null;
            lastError = "WhatsApp session logged out. Scan a new QR code to reconnect.";
            try {
              fs2.rmSync(DEFAULT_AUTH_DIR, { recursive: true, force: true });
            } catch {
            }
            return;
          }
          if (connectionReplaced) {
            connectionState = "disconnected";
            qrDataUrl = null;
            lastError = "WhatsApp session was opened in another location. Click Connect to reclaim this server session.";
            return;
          }
          if (restartRequired) {
            connectionState = "connecting";
            qrDataUrl = null;
            lastError = null;
            if (!manualDisconnect) {
              reconnectTimer = setTimeout(() => {
                connectBaileys().catch((err) => {
                  console.error(
                    "[Baileys] Post-pairing restart failed:",
                    err instanceof Error ? err.message : err
                  );
                });
              }, 300);
            }
            return;
          }
          connectionState = "disconnected";
          lastError = lastDisconnect?.error instanceof Error ? lastDisconnect.error.message : "WhatsApp connection closed.";
          if (!manualDisconnect) {
            reconnectTimer = setTimeout(() => {
              connectBaileys().catch((err) => {
                console.error("[Baileys] Reconnect failed:", err instanceof Error ? err.message : err);
              });
            }, 5e3);
          }
        }
      });
    } catch (err) {
      connectionState = "disconnected";
      activeSocket = null;
      lastError = err instanceof Error ? err.message : "Unable to start Baileys WhatsApp client.";
    } finally {
      connectingPromise = null;
    }
    return getBaileysStatus();
  })();
  return connectingPromise;
}
async function disconnectBaileys(clearSession = false) {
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
        sock.end(void 0);
      }
    } catch {
    }
  }
  if (clearSession) {
    try {
      fs2.rmSync(DEFAULT_AUTH_DIR, { recursive: true, force: true });
    } catch {
    }
  }
  connectionState = "disconnected";
  connectedPhone = null;
  qrDataUrl = null;
  return getBaileysStatus();
}
async function sendBaileysWhatsAppMessage(toPhoneRaw, message) {
  if (!isBaileysConnected() || !activeSocket) {
    return {
      sent: false,
      provider: "WhatsApp Dispatch Queue",
      deliveryStatus: "Queued (Configure API Token)",
      error: "Baileys WhatsApp is not connected. Call POST /api/staff/whatsapp/connect and scan the QR code."
    };
  }
  const jid = toWhatsAppJid(toPhoneRaw);
  if (!jid) {
    return {
      sent: false,
      provider: "Baileys WhatsApp",
      deliveryStatus: "Failed",
      error: `Invalid recipient phone number: "${toPhoneRaw}"`
    };
  }
  const sock = activeSocket;
  const withTimeout = async (promise, ms, label) => {
    let timer;
    try {
      return await Promise.race([
        promise,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms.`)), ms);
        })
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
  try {
    const check = await withTimeout(sock.onWhatsApp(jid), 1e4, "WhatsApp lookup");
    const exists = Array.isArray(check) && check.length > 0 ? check[0] : null;
    if (exists && exists.exists === false) {
      return {
        sent: false,
        provider: "Baileys WhatsApp",
        deliveryStatus: "Failed",
        error: `Number "${toPhoneRaw}" is not registered on WhatsApp.`
      };
    }
    const targetJid = exists?.exists && exists.jid ? exists.jid : jid;
    const sentMsg = await withTimeout(
      sock.sendMessage(targetJid, { text: message }),
      15e3,
      "WhatsApp message dispatch"
    );
    return {
      sent: true,
      provider: "Baileys WhatsApp",
      deliveryStatus: "Delivered",
      providerMessageId: sentMsg?.key?.id || void 0
    };
  } catch (err) {
    return {
      sent: false,
      provider: "Baileys WhatsApp",
      deliveryStatus: "Failed",
      error: err instanceof Error ? err.message : "Failed to send WhatsApp message via Baileys."
    };
  }
}
function buildTwoDayExpiryReminderText(member) {
  return `Assalam-o-Alaikum ${member.name} (${member.memberCode}), this is a reminder from FitBase Fitness Center that your ${member.membershipTier} membership expires in 2 days on ${member.subscriptionEndDate}. Renewal dues: PKR ${member.monthlyFeePkr.toLocaleString("en-PK")}. Please renew via JazzCash/EasyPaisa in the Member Portal or at Reception (Near Marhaba Mart, Green Avenue, East Canal Road, Faisalabad \xB7 0312-8330203) so your biometric entrance access stays active.`;
}
function buildPaymentConfirmationText(params) {
  const { member, amountPkr, method, transactionRef, billingMonth, subscriptionEndDate } = params;
  return `Assalam-o-Alaikum ${member.name} (${member.memberCode}), your FitBase Fitness Center fee payment of PKR ${amountPkr.toLocaleString("en-PK")} for ${billingMonth} via ${method} (Ref: ${transactionRef}) is CONFIRMED. Your ${member.membershipTier} membership is active through ${subscriptionEndDate} and biometric entrance access is enabled. Thank you for training with FitBase \u2014 AC On. Excuses Off.`;
}
async function sendTwoDayExpirationRemindersViaBaileys(options) {
  const triggerType = options?.triggerType ?? "Daily Cron";
  const forceResendToday = options?.forceResendToday ?? false;
  const supabase = getSupabaseAdmin();
  const targetDate = getIsoDateDaysFromToday(2);
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const { data: rows, error } = await supabase.from("profiles").select("*").eq("role", "member").eq("membership_active", true).eq("subscription_end_date", targetDate).order("member_code", { ascending: true });
  if (error) {
    throw new Error(`Failed to query members expiring in 2 days: ${error.message}`);
  }
  const expiringMembers = (rows || []).map(
    (row) => mapProfileRow(row)
  );
  const results = [];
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
        status: "skipped"
      });
      continue;
    }
    const messagePreview = buildTwoDayExpiryReminderText(member);
    const digits = normalizeWhatsAppDigits(member.phone) || "923128330203";
    const whatsappDeepLink = `https://wa.me/${digits}?text=${encodeURIComponent(messagePreview)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const logId = `ntf-${Date.now()}-${crypto2.randomBytes(2).toString("hex")}`;
    const sendRes = await sendBaileysWhatsAppMessage(member.phone, messagePreview);
    const { error: logErr } = await supabase.from("notification_logs").insert({
      id: logId,
      member_id: member.id,
      member_name: member.name,
      member_code: member.memberCode,
      phone: member.phone,
      channel: "WhatsApp",
      provider: sendRes.provider,
      days_remaining: computeDaysRemaining(member.subscriptionEndDate),
      subscription_end_date: member.subscriptionEndDate,
      message_preview: messagePreview,
      delivery_status: sendRes.deliveryStatus,
      provider_message_id: sendRes.providerMessageId || null,
      whatsapp_deep_link: whatsappDeepLink,
      dispatched_at: now,
      trigger_type: triggerType
    });
    if (logErr) {
      console.error(`[Baileys] Failed to insert notification_logs row (${logId}):`, logErr.message);
    }
    if (sendRes.sent) {
      const { error: profErr } = await supabase.from("profiles").update({ last_reminder_sent_at: now }).eq("id", member.id);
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
        status: "sent",
        providerMessageId: sendRes.providerMessageId,
        logId
      });
    } else if (sendRes.deliveryStatus === "Queued (Configure API Token)") {
      queuedCount += 1;
      results.push({
        memberId: member.id,
        memberCode: member.memberCode,
        memberName: member.name,
        phone: member.phone,
        subscriptionEndDate: member.subscriptionEndDate,
        status: "queued",
        error: sendRes.error,
        logId
      });
    } else {
      failedCount += 1;
      results.push({
        memberId: member.id,
        memberCode: member.memberCode,
        memberName: member.name,
        phone: member.phone,
        subscriptionEndDate: member.subscriptionEndDate,
        status: "failed",
        error: sendRes.error,
        logId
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
    results
  };
}
async function sendPaymentConfirmationViaBaileys(params) {
  const { member, subscriptionEndDate } = params;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const messagePreview = buildPaymentConfirmationText(params);
  const digits = normalizeWhatsAppDigits(member.phone) || "923128330203";
  const whatsappDeepLink = `https://wa.me/${digits}?text=${encodeURIComponent(messagePreview)}`;
  const sendRes = await sendBaileysWhatsAppMessage(member.phone, messagePreview);
  const providerLabel = sendRes.provider === "Baileys WhatsApp" ? "Baileys WhatsApp \xB7 Payment Confirmation" : "WhatsApp Dispatch Queue \xB7 Payment Confirmation";
  const logEntry = {
    id: `ntf-pay-${Date.now()}-${crypto2.randomBytes(2).toString("hex")}`,
    memberId: member.id,
    memberName: member.name,
    memberCode: member.memberCode,
    phone: member.phone,
    channel: "WhatsApp",
    provider: providerLabel,
    daysRemaining: computeDaysRemaining(subscriptionEndDate),
    subscriptionEndDate,
    messagePreview,
    deliveryStatus: sendRes.deliveryStatus,
    providerMessageId: sendRes.providerMessageId,
    whatsappDeepLink,
    dispatchedAt: now,
    triggerType: "Manual Run"
  };
  const supabase = getSupabaseAdmin();
  const { error: payLogErr } = await supabase.from("notification_logs").insert({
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
    trigger_type: logEntry.triggerType
  });
  if (payLogErr) {
    console.error(`[Baileys] Failed to log payment confirmation (${logEntry.id}):`, payLogErr.message);
  }
  return logEntry;
}

// server/accessControl.ts
import crypto3 from "node:crypto";
function getDoorControllerSecret() {
  return process.env.DOOR_CONTROLLER_SECRET?.trim() || process.env.HARDWARE_AGENT_KEY?.trim() || getBiometricSalt();
}
function isAllowedControllerUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function buildDoorControllerCommand(params) {
  const pulseDurationMs = Number(process.env.DOOR_UNLOCK_DURATION_MS || 4e3);
  const clampedPulse = Number.isFinite(pulseDurationMs) ? Math.min(15e3, Math.max(1e3, Math.round(pulseDurationMs))) : 4e3;
  const command = params.decision === "ALLOW_UNLOCK" ? "UNLOCK" : "KEEP_LOCKED";
  const relayAction = command === "UNLOCK" ? "PULSE_OPEN" : "LOCK_DENY";
  const timestamp = (/* @__PURE__ */ new Date()).toISOString();
  const nonce = crypto3.randomBytes(8).toString("hex");
  const signingInput = `${command}|${params.deviceId}|${params.memberCode}|${clampedPulse}|${timestamp}|${nonce}`;
  const hmacSignature = crypto3.createHmac("sha256", getDoorControllerSecret()).update(signingInput).digest("hex");
  return {
    command,
    relayAction,
    pulseDurationMs: command === "UNLOCK" ? clampedPulse : 0,
    alarmBuzzer: command === "KEEP_LOCKED",
    deviceId: params.deviceId,
    memberCode: params.memberCode,
    reason: params.reason,
    timestamp,
    nonce,
    hmacSignature,
    dispatchedToController: false
  };
}
async function dispatchDoorCommandToController(doorCommand) {
  const controllerUrl = process.env.DOOR_CONTROLLER_URL?.trim();
  if (!controllerUrl || !isAllowedControllerUrl(controllerUrl)) {
    return doorCommand;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3e3);
  try {
    const headers = {
      "Content-Type": "application/json",
      "X-FitBase-Signature": doorCommand.hmacSignature
    };
    if (process.env.HARDWARE_AGENT_KEY?.trim()) {
      headers["X-Hardware-Agent-Key"] = process.env.HARDWARE_AGENT_KEY.trim();
    }
    const res = await fetch(controllerUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(doorCommand),
      signal: controller.signal
    });
    return {
      ...doorCommand,
      dispatchedToController: res.ok,
      controllerStatusCode: res.status
    };
  } catch {
    return {
      ...doorCommand,
      dispatchedToController: false
    };
  } finally {
    clearTimeout(timer);
  }
}
function evaluateMemberGateAccess(member) {
  if (member.membershipActive === false) {
    return {
      decision: "DENY_LOCKED",
      accessOutcome: "Denied - Inactive",
      alertLevel: "unauthorized",
      reason: `Membership for ${member.memberCode} is suspended/inactive. Door remains locked.`
    };
  }
  if (isMembershipExpired(member)) {
    return {
      decision: "DENY_LOCKED",
      accessOutcome: "Denied - Expired",
      alertLevel: "overdue",
      reason: `Membership expired on ${member.subscriptionEndDate}. Please renew at Reception. Door remains locked.`
    };
  }
  if (member.feeStatus !== "Paid") {
    return {
      decision: "DENY_LOCKED",
      accessOutcome: "Denied - Unpaid",
      alertLevel: member.feeStatus === "Pending Verification" ? "pending_review" : "overdue",
      reason: member.feeStatus === "Pending Verification" ? `Fee payment is Pending Verification. Please confirm at Reception before entry. Door remains locked.` : `Monthly fee of PKR ${member.monthlyFeePkr.toLocaleString("en-PK")} is ${member.feeStatus}. Door remains locked.`
    };
  }
  return {
    decision: "ALLOW_UNLOCK",
    accessOutcome: "Granted",
    alertLevel: "clear",
    reason: `Fee status is Paid and membership is active through ${member.subscriptionEndDate}. Gate unlocked.`
  };
}
async function verifyEntranceGateAccess(input) {
  const supabase = getSupabaseAdmin();
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const deviceId = input.hardwareSerial?.trim() || input.deviceName?.trim() || "MAIN-ENTRANCE-GATE-01";
  const zoneLabel = input.zoneOrClass?.trim() || "Main Gate";
  const modality = input.biometricType === "face" ? "Face ID Scanner" : "Biometric Scanner";
  const protocolTag = input.captureProtocol || "Gate Controller Bridge";
  let bioRowRaw = null;
  let member = null;
  if (input.credentialId && input.credentialId.trim().length >= 16) {
    const { data } = await supabase.from("biometric_profiles").select("*").eq("credential_id", input.credentialId.trim()).maybeSingle();
    if (data) bioRowRaw = data;
  }
  if (!bioRowRaw && input.rawSignal && isValidHardwareBiometricSignal(input.rawSignal)) {
    const candidateHash = hashBiometricSignal(input.rawSignal.trim());
    const { data } = await supabase.from("biometric_profiles").select("*").eq("template_hash", candidateHash).maybeSingle();
    if (data) bioRowRaw = data;
  }
  if (bioRowRaw) {
    const bioMatch = mapBiometricRow(bioRowRaw);
    if (bioMatch.enrollmentStatus !== "Enrolled") {
      member = await getProfileById(bioMatch.memberId);
      const reason = `Biometric credential for ${bioMatch.memberCode} is ${bioMatch.enrollmentStatus}. Access denied.`;
      const doorCommand2 = await dispatchDoorCommandToController(
        buildDoorControllerCommand({
          decision: "DENY_LOCKED",
          memberCode: bioMatch.memberCode,
          deviceId,
          reason
        })
      );
      let attendanceEntry = null;
      if (member) {
        const { data: attRow2, error: denyAttErr } = await supabase.from("attendance_logs").insert({
          id: `att-deny-${Date.now()}-${crypto3.randomBytes(2).toString("hex")}`,
          member_id: member.id,
          member_name: member.name,
          member_code: member.memberCode,
          check_in_time: now,
          zone_or_class: zoneLabel,
          verified_by: `${input.operatorName} \xB7 ${protocolTag}`,
          verification_source: "Biometric Scanner",
          device_name: deviceId,
          match_confidence: input.matchConfidence ?? 99,
          fee_status_at_check_in: member.feeStatus,
          access_outcome: "Unauthorized - Biometric Suspended"
        }).select("*").single();
        if (denyAttErr) {
          console.error("[AccessControl] Failed to log suspended biometric attempt:", denyAttErr.message);
        } else if (attRow2) {
          attendanceEntry = mapAttendanceRow(attRow2);
        }
      }
      return {
        matched: true,
        accessDecision: "DENY_LOCKED",
        doorLocked: true,
        doorCommand: doorCommand2,
        alertLevel: "unauthorized",
        alertMessage: reason,
        member,
        attendanceEntry
      };
    }
    member = await getProfileById(bioMatch.memberId);
    const { error: matchUpdErr } = await supabase.from("biometric_profiles").update({ last_matched_at: now }).eq("id", bioMatch.id);
    if (matchUpdErr) {
      console.error("[AccessControl] Failed to update biometric last_matched_at:", matchUpdErr.message);
    }
    sanitizeBiometricRow(bioMatch);
  } else if (input.memberId?.trim()) {
    const rawId = input.memberId.trim();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawId);
    if (isUuid) {
      member = await getProfileById(rawId);
    } else {
      const { data } = await supabase.from("profiles").select("*").eq("member_code", rawId.toUpperCase()).maybeSingle();
      if (data) member = mapProfileRow(data);
    }
  } else if (input.memberCode?.trim()) {
    const { data } = await supabase.from("profiles").select("*").eq("member_code", input.memberCode.trim().toUpperCase()).maybeSingle();
    if (data) member = mapProfileRow(data);
  }
  if (!member) {
    const reason = "Unrecognized biometric scan. No matching active member record found. Door locked.";
    const doorCommand2 = await dispatchDoorCommandToController(
      buildDoorControllerCommand({
        decision: "DENY_LOCKED",
        memberCode: input.memberCode?.trim() || "UNKNOWN",
        deviceId,
        reason
      })
    );
    return {
      matched: false,
      accessDecision: "DENY_LOCKED",
      doorLocked: true,
      doorCommand: doorCommand2,
      alertLevel: "unauthorized",
      alertMessage: reason,
      member: null,
      attendanceEntry: null
    };
  }
  const evalResult = evaluateMemberGateAccess(member);
  const confidence = typeof input.matchConfidence === "number" ? Number(Math.min(99.9, Math.max(80, input.matchConfidence)).toFixed(1)) : 99.1;
  const doorCommand = await dispatchDoorCommandToController(
    buildDoorControllerCommand({
      decision: evalResult.decision,
      memberCode: member.memberCode,
      deviceId,
      reason: evalResult.reason
    })
  );
  const { data: attRow, error: attErr } = await supabase.from("attendance_logs").insert({
    id: `att-${evalResult.decision === "ALLOW_UNLOCK" ? "ok" : "deny"}-${Date.now()}-${crypto3.randomBytes(2).toString("hex")}`,
    member_id: member.id,
    member_name: member.name,
    member_code: member.memberCode,
    check_in_time: now,
    zone_or_class: zoneLabel,
    verified_by: `${input.operatorName} \xB7 ${modality} \xB7 ${protocolTag}`,
    verification_source: "Biometric Scanner",
    device_name: deviceId,
    match_confidence: confidence,
    fee_status_at_check_in: member.feeStatus,
    access_outcome: evalResult.accessOutcome
  }).select("*").single();
  if (attErr) throw new Error(attErr.message);
  return {
    matched: true,
    accessDecision: evalResult.decision,
    doorLocked: evalResult.decision !== "ALLOW_UNLOCK",
    doorCommand,
    alertLevel: evalResult.alertLevel,
    alertMessage: evalResult.reason,
    member,
    attendanceEntry: mapAttendanceRow(attRow)
  };
}

// server.ts
var PORT = Number(process.env.PORT || 3e3);
var IS_VERCEL = Boolean(process.env.VERCEL);
function planMonths(tier) {
  const t = (tier || "").toLowerCase();
  if (t.startsWith("12")) return 12;
  if (t.startsWith("6")) return 6;
  if (t.startsWith("3")) return 3;
  return 1;
}
function addMonthsIso(isoDate, months) {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  const total = m - 1 + months;
  const ny = y + Math.floor(total / 12);
  const nm = (total % 12 + 12) % 12;
  const lastDay = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  const nd = Math.min(d, lastDay);
  return `${ny}-${String(nm + 1).padStart(2, "0")}-${String(nd).padStart(2, "0")}`;
}
function nextDueDate(currentEnd, tier) {
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const anchor = currentEnd && currentEnd > today ? currentEnd : today;
  return addMonthsIso(anchor, planMonths(tier));
}
async function syncExpiredFeeStatuses() {
  try {
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    await getSupabaseAdmin().from("profiles").update({ fee_status: "Overdue" }).eq("role", "member").eq("fee_status", "Paid").lt("subscription_end_date", today);
  } catch {
  }
}
var biometricEventBus = new EventEmitter();
biometricEventBus.setMaxListeners(50);
var RECEIPT_BUCKET = "receipts";
async function saveReceipt(file) {
  const ext = path3.extname(file.originalname || "").toLowerCase();
  const safeExt = [".png", ".jpg", ".jpeg", ".webp", ".pdf"].includes(ext) ? ext : ".png";
  const name = `receipt-${Date.now()}-${crypto4.randomBytes(16).toString("hex")}${safeExt}`;
  const storage = getSupabaseAdmin().storage;
  const put = () => storage.from(RECEIPT_BUCKET).upload(name, file.buffer, { contentType: file.mimetype });
  let { error } = await put();
  if (error && /bucket not found/i.test(error.message)) {
    await storage.createBucket(RECEIPT_BUCKET, { public: false });
    ({ error } = await put());
  }
  if (error) throw new Error(`Receipt upload failed: ${error.message}`);
  return `/uploads/${name}`;
}
var upload = multer({
  storage: multer.memoryStorage(),
  // Vercel rejects request bodies above about 4.5 MB
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only PNG, JPG, WEBP, or PDF receipts are supported."));
    }
  }
});
async function resolveUserFromToken(token) {
  if (!isSupabaseConfigured()) {
    throw new SupabaseConfigError();
  }
  const supabaseAdmin = getSupabaseAdmin();
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) {
    return null;
  }
  return getProfileById(data.user.id);
}
async function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  const token = header.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  try {
    const profile = await resolveUserFromToken(token);
    if (!profile) {
      res.status(401).json({ error: "Session expired or account not found. Please sign in again." });
      return;
    }
    req.authUser = profile;
    next();
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    res.status(401).json({ error: "Session expired. Please sign in again." });
  }
}
function requireActiveMember(req, res, next) {
  if (!req.authUser) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  if (isMembershipExpired(req.authUser)) {
    res.status(403).json({ error: "Membership Expired." });
    return;
  }
  next();
}
function requireAdmin(req, res, next) {
  if (!req.authUser || req.authUser.role !== "admin") {
    res.status(403).json({ error: "Administrator access required." });
    return;
  }
  next();
}
function requireStaff(req, res, next) {
  if (!req.authUser || req.authUser.role !== "admin" && req.authUser.role !== "reception") {
    res.status(403).json({ error: "Reception or Administrator access required." });
    return;
  }
  next();
}
function buildExpirationAlert(user, reminderDaysBefore) {
  const endDate = user.subscriptionEndDate || addDaysIso(user.joinDate, 30);
  const daysRemaining = computeDaysRemaining(endDate);
  if (daysRemaining < 0 || user.membershipActive === false) {
    return {
      status: "Expired",
      daysRemaining,
      subscriptionEndDate: endDate,
      message: "Membership Expired."
    };
  }
  if (daysRemaining <= reminderDaysBefore) {
    return {
      status: "Expiring Soon",
      daysRemaining,
      subscriptionEndDate: endDate,
      message: daysRemaining === 0 ? `Your FitBase subscription expires today (${endDate}). Please renew PKR ${user.monthlyFeePkr.toLocaleString("en-PK")} to avoid turnstile interruption.` : `Renewal due in ${daysRemaining} day${daysRemaining === 1 ? "" : "s"} (${endDate}). Submit PKR ${user.monthlyFeePkr.toLocaleString("en-PK")} via JazzCash, EasyPaisa, Bank Transfer, or Cash.`
    };
  }
  return {
    status: "Active",
    daysRemaining,
    subscriptionEndDate: endDate,
    message: `Subscription active through ${endDate} (${daysRemaining} days remaining).`
  };
}
function normalizeWhatsAppPhone(phone) {
  return normalizeWhatsAppDigits(phone) || "923128330203";
}
function buildWhatsAppMessage(user, daysRemaining) {
  const timing = daysRemaining < 0 ? `expired ${Math.abs(daysRemaining)} day(s) ago (${user.subscriptionEndDate})` : daysRemaining === 0 ? `expires today (${user.subscriptionEndDate})` : `expires in ${daysRemaining} day(s) on ${user.subscriptionEndDate}`;
  return `Assalam-o-Alaikum ${user.name} (${user.memberCode}), your FitBase (${user.membershipTier}) membership ${timing}. Package dues: PKR ${user.monthlyFeePkr.toLocaleString("en-PK")}. Renew via JazzCash/EasyPaisa in the Member Portal or at Near Marhaba Mart, Green Avenue, East Canal Road, Faisalabad (0312-8330203).`;
}
async function dispatchWhatsAppReminder(user, daysRemaining, triggerType, settings) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const messagePreview = buildWhatsAppMessage(user, daysRemaining);
  const waDigits = normalizeWhatsAppPhone(user.phone);
  const whatsappDeepLink = `https://wa.me/${waDigits}?text=${encodeURIComponent(messagePreview)}`;
  const cloudToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL?.trim();
  let provider = "WhatsApp Dispatch Queue";
  let deliveryStatus = "Queued (Configure API Token)";
  let providerMessageId;
  if (isBaileysConnected()) {
    const baileysRes = await sendBaileysWhatsAppMessage(user.phone, messagePreview);
    provider = baileysRes.provider;
    deliveryStatus = baileysRes.deliveryStatus;
    providerMessageId = baileysRes.providerMessageId;
  } else if (cloudToken && phoneNumberId) {
    provider = "WhatsApp Cloud API";
    try {
      const response = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${cloudToken}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: waDigits,
            type: "text",
            text: { body: messagePreview }
          })
        }
      );
      if (response.ok) {
        const json = await response.json();
        deliveryStatus = "Delivered";
        providerMessageId = json.messages?.[0]?.id;
      } else {
        deliveryStatus = "Failed";
      }
    } catch {
      deliveryStatus = "Failed";
    }
  } else if (webhookUrl) {
    provider = "WhatsApp Webhook";
    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: `+${waDigits}`,
          memberCode: user.memberCode,
          memberName: user.name,
          subscriptionEndDate: user.subscriptionEndDate,
          daysRemaining,
          message: messagePreview
        })
      });
      deliveryStatus = response.ok ? "Delivered" : "Failed";
    } catch {
      deliveryStatus = "Failed";
    }
  }
  const logEntry = {
    id: `ntf-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
    memberId: user.id,
    memberName: user.name,
    memberCode: user.memberCode,
    phone: user.phone,
    channel: settings.whatsappEnabled ? "WhatsApp" : "In-Portal",
    provider: settings.whatsappEnabled ? provider : "Member Portal Alert",
    daysRemaining,
    subscriptionEndDate: user.subscriptionEndDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
    messagePreview,
    deliveryStatus: settings.whatsappEnabled ? deliveryStatus : "Delivered",
    providerMessageId,
    whatsappDeepLink,
    dispatchedAt: now,
    triggerType
  };
  const supabase = getSupabaseAdmin();
  await supabase.from("notification_logs").insert({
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
    trigger_type: logEntry.triggerType
  });
  if (logEntry.deliveryStatus === "Delivered") {
    await supabase.from("profiles").update({ last_reminder_sent_at: now }).eq("id", user.id);
  }
  return logEntry;
}
async function runExpirationSweep(triggerType, options) {
  const supabase = getSupabaseAdmin();
  const [settings, members] = await Promise.all([getNotificationSettings(), getMemberProfiles()]);
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const windowDays = settings.reminderDaysBefore ?? 5;
  const skipMemberIds = options?.skipMemberIds;
  let dispatchedCount = 0;
  for (const user of members) {
    if (user.membershipActive === false) continue;
    if (skipMemberIds?.has(user.id)) continue;
    const endDate = user.subscriptionEndDate || addDaysIso(user.joinDate, 30);
    const daysRemaining = computeDaysRemaining(endDate);
    if (daysRemaining > windowDays) continue;
    if (triggerType === "Daily Cron" && user.lastReminderSentAt?.startsWith(today)) {
      continue;
    }
    await dispatchWhatsAppReminder(
      { ...user, subscriptionEndDate: endDate },
      daysRemaining,
      triggerType,
      settings
    );
    dispatchedCount += 1;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  await supabase.from("notification_settings").upsert({
    id: 1,
    reminder_days_before: settings.reminderDaysBefore,
    daily_cron_time: settings.dailyCronTime,
    whatsapp_enabled: settings.whatsappEnabled,
    last_sweep_at: now,
    last_sweep_matched_count: dispatchedCount
  });
  return { dispatchedCount, lastSweepAt: now };
}
function createTemporaryPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[crypto4.randomInt(0, alphabet.length)];
  }
  return `FB-${suffix}`;
}
function buildPasswordResetWhatsAppLink(user, tempPassword) {
  const waDigits = normalizeWhatsAppPhone(user.phone);
  const text = `Assalam-o-Alaikum ${user.name} (${user.memberCode}), your FitBase Member Portal password has been reset by Reception. Email: ${user.email} | Temporary Password: ${tempPassword}. Please sign in at the FitBase Member Portal.`;
  return `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`;
}
async function nextMemberCode() {
  const supabase = getSupabaseAdmin();
  const { count } = await supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "member");
  const base = 1001 + (count || 0);
  const candidate = `FB-${base}`;
  const { data: existing } = await supabase.from("profiles").select("id").eq("member_code", candidate).maybeSingle();
  if (!existing) return candidate;
  return `FB-${base}-${crypto4.randomInt(10, 99)}`;
}
async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));
  app.use("/uploads", express.static(UPLOADS_DIR));
  app.get("/uploads/:file", async (req, res, next) => {
    try {
      const { data } = await getSupabaseAdmin().storage.from(RECEIPT_BUCKET).createSignedUrl(req.params.file, 60);
      if (!data) {
        res.status(404).json({ error: "Receipt not found." });
        return;
      }
      res.redirect(data.signedUrl);
    } catch (err) {
      next(err);
    }
  });
  app.get("/api/public/config", (_req, res) => {
    res.json(getSupabasePublicConfig());
  });
  app.get("/api/health", async (_req, res) => {
    const configured = isSupabaseConfigured();
    if (!configured) {
      res.status(503).json({
        ok: false,
        configured: false,
        error: "Supabase environment variables are not configured.",
        tables: {}
      });
      return;
    }
    const tableNames = [
      "profiles",
      "trainers",
      "gym_classes",
      "biometric_profiles",
      "performance_logs",
      "member_goals",
      "attendance_logs",
      "payment_submissions",
      "feedback_entries",
      "notification_logs",
      "notification_settings",
      "password_reset_requests"
    ];
    try {
      const supabaseAdmin = getSupabaseAdmin();
      const entries = await Promise.all(
        tableNames.map(async (table) => {
          const { count, error } = await supabaseAdmin.from(table).select("*", { count: "exact", head: true });
          return [
            table,
            error ? { ok: false, count: null, error: error.message } : { ok: true, count: count ?? 0 }
          ];
        })
      );
      const tables = Object.fromEntries(entries);
      const allOk = entries.every(([, status]) => status.ok);
      res.status(allOk ? 200 : 503).json({
        ok: allOk,
        configured: true,
        checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
        tables
      });
    } catch (err) {
      res.status(503).json({
        ok: false,
        configured: true,
        error: err instanceof Error ? err.message : "Unable to reach Supabase.",
        tables: {}
      });
    }
  });
  app.get("/api/public/overview", async (_req, res) => {
    if (!isSupabaseConfigured()) {
      res.json({ classes: [], trainers: [], tiers: TIER_FEES });
      return;
    }
    try {
      const [classes, trainers] = await Promise.all([getGymClasses(), getTrainers()]);
      res.json({ classes, trainers, tiers: TIER_FEES });
    } catch {
      res.json({ classes: [], trainers: [], tiers: TIER_FEES });
    }
  });
  app.post("/api/chat", async (req, res) => {
    const { message, history } = req.body;
    if (!message?.trim()) {
      res.status(400).json({ error: "Please type a message before sending." });
      return;
    }
    try {
      let trainers = [];
      let classes = [];
      if (isSupabaseConfigured()) {
        [trainers, classes] = await Promise.all([getTrainers(), getGymClasses()]);
      }
      const reply = await askFitBaseConcierge({
        message,
        history,
        trainers,
        classes
      });
      res.json({ reply });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "FitBase AI Concierge is temporarily unavailable. Please try again.";
      const status = msg.includes("GEMINI_API_KEY") ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });
  app.post("/api/public/inquiries", async (req, res, next) => {
    try {
      const { name, email, message, category } = req.body;
      if (!name?.trim() || !email?.trim() || !message?.trim()) {
        res.status(400).json({ error: "Name, email, and message are required." });
        return;
      }
      const supabase = getSupabaseAdmin();
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const id = `fbk-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`;
      const resolvedCategory = category === "Billing" || category === "Trainer" ? category : "General Inquiry";
      const { data, error } = await supabase.from("feedback_entries").insert({
        id,
        member_id: null,
        author_name: name.trim(),
        author_email: email.trim().toLowerCase(),
        category: resolvedCategory,
        rating: 5,
        message: message.trim(),
        status: "Open",
        created_at: now,
        updated_at: now
      }).select("*").single();
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.status(201).json({ entry: mapFeedbackRow(data) });
    } catch (err) {
      next(err);
    }
  });
  app.post("/api/auth/login", async (req, res, next) => {
    try {
      const { email, password } = req.body;
      if (!email?.trim() || !password) {
        res.status(400).json({ error: "Email and password are required." });
        return;
      }
      const supabaseAnon = getSupabaseAnon();
      const { data: authData, error: authError } = await supabaseAnon.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password
      });
      if (authError || !authData.user || !authData.session) {
        res.status(401).json({ error: "Invalid email or password." });
        return;
      }
      const profile = await getProfileById(authData.user.id);
      if (!profile) {
        res.status(403).json({
          error: "Account profile record not found. Please contact FitBase Reception."
        });
        return;
      }
      if (isMembershipExpired(profile)) {
        res.status(403).json({ error: "Membership Expired." });
        return;
      }
      res.json({
        token: authData.session.access_token,
        refreshToken: authData.session.refresh_token,
        user: profile
      });
    } catch (err) {
      next(err);
    }
  });
  app.post("/api/auth/oauth-sync", async (req, res, next) => {
    try {
      const authHeader = req.header("Authorization");
      const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!token) {
        res.status(401).json({ error: "Missing OAuth access token." });
        return;
      }
      const supabaseAdmin = getSupabaseAdmin();
      const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);
      if (authError || !authData.user) {
        res.status(401).json({ error: "Invalid or expired Google session token." });
        return;
      }
      const authUser = authData.user;
      const verifiedEmail = (authUser.email || "").trim().toLowerCase();
      if (!verifiedEmail) {
        res.status(400).json({ error: "Google account did not provide a verified email address." });
        return;
      }
      let profile = await getProfileById(authUser.id);
      if (!profile) {
        const { data: existingByEmail } = await supabaseAdmin.from("profiles").select("id").eq("email", verifiedEmail).maybeSingle();
        if (existingByEmail && existingByEmail.id !== authUser.id) {
          res.status(409).json({
            error: "An account with this email already exists using email & password. Please sign in with your password."
          });
          return;
        }
        const trainers = await getTrainers();
        const memberCode = await nextMemberCode();
        const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
        const tier = "Official Package";
        const endDate = addMonthsIso(today, planMonths(tier));
        const meta = authUser.user_metadata || {};
        const rawName = typeof meta.full_name === "string" && meta.full_name.trim() || typeof meta.name === "string" && meta.name.trim() || verifiedEmail.split("@")[0] || "FitBase Member";
        const phone = typeof meta.phone === "string" && meta.phone.trim() ? meta.phone.trim() : "+92 312 8330203";
        const { data: insertedProfile, error: profileError } = await supabaseAdmin.from("profiles").insert({
          id: authUser.id,
          member_code: memberCode,
          name: rawName,
          email: verifiedEmail,
          phone,
          role: "member",
          membership_tier: tier,
          base_monthly_fee_pkr: TIER_FEES[tier],
          discount_pkr: 0,
          monthly_fee_pkr: TIER_FEES[tier],
          fee_status: "Overdue",
          fee_paid_through: "Unpaid",
          subscription_end_date: endDate,
          join_date: today,
          assigned_trainer_id: trainers[0]?.id || null,
          membership_active: true,
          biometric_status: "Not Enrolled"
        }).select("*").single();
        if (profileError || !insertedProfile) {
          res.status(400).json({ error: profileError?.message || "Unable to provision Google member profile." });
          return;
        }
        profile = mapProfileRow(insertedProfile);
      }
      if (isMembershipExpired(profile)) {
        res.status(403).json({ error: "Membership Expired." });
        return;
      }
      res.json({
        token,
        user: profile
      });
    } catch (err) {
      next(err);
    }
  });
  app.post("/api/auth/register", async (req, res, next) => {
    try {
      const { name, email, phone, password, membershipTier } = req.body;
      if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
        res.status(400).json({ error: "Name, valid email, and password (min 6 chars) are required." });
        return;
      }
      const tier = membershipTier && TIER_FEES[membershipTier] ? membershipTier : "Official Package";
      const normalizedEmail = email.trim().toLowerCase();
      const supabaseAdmin = getSupabaseAdmin();
      const supabaseAnon = getSupabaseAnon();
      const { data: existingProfile } = await supabaseAdmin.from("profiles").select("id").eq("email", normalizedEmail).maybeSingle();
      if (existingProfile) {
        res.status(409).json({ error: "An account with this email already exists." });
        return;
      }
      const { data: createdAuth, error: createAuthError } = await supabaseAdmin.auth.admin.createUser({
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: { name: name.trim() }
      });
      if (createAuthError || !createdAuth.user) {
        const status = createAuthError?.message?.toLowerCase().includes("already") ? 409 : 400;
        res.status(status).json({
          error: createAuthError?.message || "Unable to register account."
        });
        return;
      }
      const trainers = await getTrainers();
      const memberCode = await nextMemberCode();
      const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      const endDate = addMonthsIso(today, planMonths(tier));
      const { data: insertedProfile, error: profileError } = await supabaseAdmin.from("profiles").insert({
        id: createdAuth.user.id,
        member_code: memberCode,
        name: name.trim(),
        email: normalizedEmail,
        phone: phone?.trim() || "+92 312 8330203",
        role: "member",
        membership_tier: tier,
        base_monthly_fee_pkr: TIER_FEES[tier],
        discount_pkr: 0,
        monthly_fee_pkr: TIER_FEES[tier],
        fee_status: "Overdue",
        fee_paid_through: "Unpaid",
        subscription_end_date: endDate,
        join_date: today,
        assigned_trainer_id: trainers[0]?.id || null,
        membership_active: true,
        biometric_status: "Not Enrolled"
      }).select("*").single();
      if (profileError || !insertedProfile) {
        await supabaseAdmin.auth.admin.deleteUser(createdAuth.user.id);
        res.status(400).json({ error: profileError?.message || "Unable to create member profile." });
        return;
      }
      const { data: signInData, error: signInError } = await supabaseAnon.auth.signInWithPassword({
        email: normalizedEmail,
        password
      });
      if (signInError || !signInData.session) {
        res.status(500).json({ error: "Account created, please sign in." });
        return;
      }
      res.status(201).json({
        token: signInData.session.access_token,
        refreshToken: signInData.session.refresh_token,
        user: mapProfileRow(insertedProfile)
      });
    } catch (err) {
      next(err);
    }
  });
  app.post("/api/auth/forgot-password", async (req, res, next) => {
    try {
      const { identifier, phone, note } = req.body;
      if (!identifier?.trim() || !phone?.trim()) {
        res.status(400).json({
          error: "Email address (or Member ID) and registered phone number are required."
        });
        return;
      }
      const supabase = getSupabaseAdmin();
      const lookup = identifier.trim();
      let memberRow = null;
      const { data: byEmail } = await supabase.from("profiles").select("*").eq("role", "member").ilike("email", lookup).limit(1).maybeSingle();
      if (byEmail) {
        memberRow = byEmail;
      } else {
        const { data: byCode } = await supabase.from("profiles").select("*").eq("role", "member").ilike("member_code", lookup).limit(1).maybeSingle();
        if (byCode) {
          memberRow = byCode;
        }
      }
      if (!memberRow) {
        res.status(404).json({
          error: "No FitBase member account found matching that email or member code."
        });
        return;
      }
      const member = mapProfileRow(memberRow);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const { data: existingPending } = await supabase.from("password_reset_requests").select("*").eq("member_id", member.id).eq("status", "Pending").maybeSingle();
      let savedRequest;
      if (existingPending) {
        const { data: updated, error: updateErr } = await supabase.from("password_reset_requests").update({
          phone_provided: phone.trim(),
          note: note?.trim() || String(existingPending.note || "Member forgot password."),
          requested_at: now
        }).eq("id", existingPending.id).select("*").single();
        if (updateErr) throw new Error(updateErr.message);
        savedRequest = mapPasswordResetRow(updated);
      } else {
        const newId = `pwr-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`;
        const { data: inserted, error: insertErr } = await supabase.from("password_reset_requests").insert({
          id: newId,
          member_id: member.id,
          member_code: member.memberCode,
          member_name: member.name,
          email: member.email,
          phone_provided: phone.trim(),
          registered_phone: member.phone,
          note: note?.trim() || "Member requested password reset from login screen.",
          status: "Pending",
          trigger_source: "Member Forgot Password",
          requested_at: now
        }).select("*").single();
        if (insertErr) throw new Error(insertErr.message);
        savedRequest = mapPasswordResetRow(inserted);
      }
      res.status(201).json({
        request: {
          id: savedRequest.id,
          memberCode: savedRequest.memberCode,
          memberName: savedRequest.memberName,
          status: savedRequest.status,
          requestedAt: savedRequest.requestedAt
        },
        message: "Your password reset request has been sent to the FitBase Reception Desk. Visit reception or contact 0312-8330203 on WhatsApp to receive your temporary password."
      });
    } catch (err) {
      next(err);
    }
  });
  app.get("/api/auth/me", requireAuth, (req, res) => {
    if (isMembershipExpired(req.authUser)) {
      res.status(403).json({ error: "Membership Expired." });
      return;
    }
    res.json({ user: req.authUser });
  });
  app.get(
    "/api/member/dashboard",
    requireAuth,
    requireActiveMember,
    async (req, res, next) => {
      try {
        const supabase = getSupabaseAdmin();
        const memberId = req.authUser.id;
        const [
          settings,
          notifRes,
          perfRes,
          goalsRes,
          attRes,
          payRes,
          classes,
          fbRes,
          trainers
        ] = await Promise.all([
          getNotificationSettings(),
          supabase.from("notification_logs").select("*").eq("member_id", memberId).order("dispatched_at", { ascending: false }),
          supabase.from("performance_logs").select("*").eq("member_id", memberId).order("date", { ascending: true }),
          supabase.from("member_goals").select("*").eq("member_id", memberId),
          supabase.from("attendance_logs").select("*").eq("member_id", memberId).order("check_in_time", { ascending: false }),
          supabase.from("payment_submissions").select("*").eq("member_id", memberId).order("submitted_at", { ascending: false }),
          getGymClasses(),
          supabase.from("feedback_entries").select("*").eq("member_id", memberId).order("created_at", { ascending: false }),
          getTrainers()
        ]);
        res.json({
          profile: req.authUser,
          expirationAlert: buildExpirationAlert(req.authUser, settings.reminderDaysBefore),
          notifications: (notifRes.data || []).map(
            (r) => mapNotificationLogRow(r)
          ),
          performanceLogs: (perfRes.data || []).map(
            (r) => mapPerformanceRow(r)
          ),
          goals: (goalsRes.data || []).map((r) => mapGoalRow(r)),
          attendanceLogs: (attRes.data || []).map(
            (r) => mapAttendanceRow(r)
          ),
          payments: (payRes.data || []).map((r) => mapPaymentRow(r)),
          classes,
          feedback: (fbRes.data || []).map((r) => mapFeedbackRow(r)),
          trainers
        });
      } catch (err) {
        next(err);
      }
    }
  );
  app.post(
    "/api/member/classes/:classId/toggle",
    requireAuth,
    requireActiveMember,
    async (req, res, next) => {
      try {
        const supabase = getSupabaseAdmin();
        const { data: clsRow, error: clsErr } = await supabase.from("gym_classes").select("*").eq("id", req.params.classId).maybeSingle();
        if (clsErr) throw new Error(clsErr.message);
        if (!clsRow) {
          res.status(404).json({ error: "Class not found." });
          return;
        }
        const cls = mapClassRow(clsRow);
        const userId = req.authUser.id;
        const isBooked = cls.bookedMemberIds.includes(userId);
        let nextBooked;
        if (isBooked) {
          nextBooked = cls.bookedMemberIds.filter((id) => id !== userId);
        } else {
          if (cls.bookedMemberIds.length >= cls.capacity) {
            res.status(400).json({ error: "Class is currently at full capacity." });
            return;
          }
          nextBooked = [...cls.bookedMemberIds, userId];
        }
        const { error: updateErr } = await supabase.from("gym_classes").update({ booked_member_ids: nextBooked }).eq("id", cls.id);
        if (updateErr) throw new Error(updateErr.message);
        const classes = await getGymClasses();
        res.json({ classes, booked: !isBooked });
      } catch (err) {
        next(err);
      }
    }
  );
  app.post(
    "/api/member/performance",
    requireAuth,
    requireActiveMember,
    async (req, res, next) => {
      try {
        const { date, metric, category, value, unit, notes } = req.body;
        if (!metric?.trim() || typeof value !== "number" || Number.isNaN(value) || !unit?.trim()) {
          res.status(400).json({ error: "Metric name, numeric value, and unit are required." });
          return;
        }
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase.from("performance_logs").insert({
          id: `prf-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
          member_id: req.authUser.id,
          date: date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
          metric: metric.trim(),
          category: category || "Strength Lift",
          value,
          unit: unit.trim(),
          notes: notes?.trim() || ""
        }).select("*").single();
        if (error) throw new Error(error.message);
        res.status(201).json({ entry: mapPerformanceRow(data) });
      } catch (err) {
        next(err);
      }
    }
  );
  app.delete(
    "/api/member/performance/:logId",
    requireAuth,
    requireActiveMember,
    async (req, res, next) => {
      try {
        const supabase = getSupabaseAdmin();
        const { data: deleted, error } = await supabase.from("performance_logs").delete().eq("id", req.params.logId).eq("member_id", req.authUser.id).select("id");
        if (error) throw new Error(error.message);
        if (!deleted || deleted.length === 0) {
          res.status(404).json({ error: "Performance entry not found." });
          return;
        }
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );
  app.post(
    "/api/member/goals",
    requireAuth,
    requireActiveMember,
    async (req, res, next) => {
      try {
        const { title, metric, startValue, currentValue, targetValue, unit, deadline } = req.body;
        if (!title?.trim() || !metric?.trim() || typeof targetValue !== "number" || !unit?.trim() || !deadline) {
          res.status(400).json({ error: "Title, metric, target value, unit, and deadline are required." });
          return;
        }
        const start = typeof startValue === "number" ? startValue : 0;
        const current = typeof currentValue === "number" ? currentValue : start;
        const status = current >= targetValue && targetValue > start ? "Achieved" : "Active";
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase.from("member_goals").insert({
          id: `gol-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
          member_id: req.authUser.id,
          title: title.trim(),
          metric: metric.trim(),
          start_value: start,
          current_value: current,
          target_value: targetValue,
          unit: unit.trim(),
          deadline,
          status
        }).select("*").single();
        if (error) throw new Error(error.message);
        res.status(201).json({ goal: mapGoalRow(data) });
      } catch (err) {
        next(err);
      }
    }
  );
  app.patch(
    "/api/member/goals/:goalId",
    requireAuth,
    requireActiveMember,
    async (req, res, next) => {
      try {
        const { currentValue, status } = req.body;
        const patch = {};
        if (typeof currentValue === "number" && !Number.isNaN(currentValue)) {
          patch.current_value = currentValue;
        }
        if (status === "Active" || status === "Achieved") {
          patch.status = status;
        }
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase.from("member_goals").update(patch).eq("id", req.params.goalId).eq("member_id", req.authUser.id).select("*").maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) {
          res.status(404).json({ error: "Goal not found." });
          return;
        }
        res.json({ goal: mapGoalRow(data) });
      } catch (err) {
        next(err);
      }
    }
  );
  app.delete(
    "/api/member/goals/:goalId",
    requireAuth,
    requireActiveMember,
    async (req, res, next) => {
      try {
        const supabase = getSupabaseAdmin();
        const { data: deleted, error } = await supabase.from("member_goals").delete().eq("id", req.params.goalId).eq("member_id", req.authUser.id).select("id");
        if (error) throw new Error(error.message);
        if (!deleted || deleted.length === 0) {
          res.status(404).json({ error: "Goal not found." });
          return;
        }
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );
  app.post(
    "/api/member/attendance/checkin",
    requireAuth,
    requireActiveMember,
    async (req, res, next) => {
      try {
        const { zoneOrClass } = req.body;
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase.from("attendance_logs").insert({
          id: `att-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
          member_id: req.authUser.id,
          member_name: req.authUser.name,
          member_code: req.authUser.memberCode,
          check_in_time: (/* @__PURE__ */ new Date()).toISOString(),
          zone_or_class: zoneOrClass?.trim() || "Main Iron Rack Bay",
          verified_by: "Member Self Check-In",
          verification_source: "Member Self Check-In",
          fee_status_at_check_in: req.authUser.feeStatus,
          access_outcome: req.authUser.feeStatus === "Paid" ? "Granted" : "Granted with Due Alert"
        }).select("*").single();
        if (error) throw new Error(error.message);
        res.status(201).json({ entry: mapAttendanceRow(data) });
      } catch (err) {
        next(err);
      }
    }
  );
  app.post(
    "/api/member/payments",
    requireAuth,
    requireActiveMember,
    upload.single("receipt"),
    async (req, res, next) => {
      try {
        const { method, transactionRef, billingMonth, amountPkr, notes } = req.body;
        const validMethods = ["JazzCash", "EasyPaisa", "Cash", "Bank Transfer"];
        if (!method || !validMethods.includes(method)) {
          res.status(400).json({
            error: "Select a valid payment method (JazzCash, EasyPaisa, Cash, or Bank Transfer)."
          });
          return;
        }
        if (!transactionRef?.trim()) {
          res.status(400).json({ error: "Transaction Reference / Receipt Number is required." });
          return;
        }
        if (method !== "Cash" && !req.file) {
          res.status(400).json({
            error: "Please upload a payment screenshot or receipt for online/bank verification."
          });
          return;
        }
        const user = req.authUser;
        const parsedAmount = Number(amountPkr) || user.monthlyFeePkr || 7e3;
        const supabase = getSupabaseAdmin();
        const { data: insertedPay, error: payErr } = await supabase.from("payment_submissions").insert({
          id: `pay-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
          member_id: user.id,
          member_name: user.name,
          member_code: user.memberCode,
          membership_tier: user.membershipTier,
          billing_month: billingMonth?.trim() || (/* @__PURE__ */ new Date()).toISOString().slice(0, 7),
          amount_pkr: parsedAmount,
          method,
          transaction_ref: transactionRef.trim(),
          receipt_url: req.file ? await saveReceipt(req.file) : null,
          receipt_file_name: req.file ? req.file.originalname : null,
          notes: notes?.trim() || "",
          status: "Pending",
          submitted_at: (/* @__PURE__ */ new Date()).toISOString()
        }).select("*").single();
        if (payErr) throw new Error(payErr.message);
        const { data: updatedProfile, error: profErr } = await supabase.from("profiles").update({ fee_status: "Pending Verification" }).eq("id", user.id).select("*").single();
        if (profErr) throw new Error(profErr.message);
        res.status(201).json({
          payment: mapPaymentRow(insertedPay),
          profile: mapProfileRow(updatedProfile)
        });
      } catch (err) {
        next(err);
      }
    }
  );
  app.post(
    "/api/member/feedback",
    requireAuth,
    requireActiveMember,
    async (req, res, next) => {
      try {
        const { category, trainerId, rating, message } = req.body;
        if (!message?.trim()) {
          res.status(400).json({ error: "Feedback message cannot be empty." });
          return;
        }
        const supabase = getSupabaseAdmin();
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const { data, error } = await supabase.from("feedback_entries").insert({
          id: `fbk-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
          member_id: req.authUser.id,
          author_name: req.authUser.name,
          author_email: req.authUser.email,
          category: category || "Facility",
          trainer_id: trainerId || null,
          rating: typeof rating === "number" ? Math.min(5, Math.max(1, rating)) : 5,
          message: message.trim(),
          status: "Open",
          created_at: now,
          updated_at: now
        }).select("*").single();
        if (error) throw new Error(error.message);
        res.status(201).json({ entry: mapFeedbackRow(data) });
      } catch (err) {
        next(err);
      }
    }
  );
  app.get("/api/admin/overview", requireAuth, requireAdmin, async (_req, res, next) => {
    try {
      await syncExpiredFeeStatuses();
      const supabase = getSupabaseAdmin();
      const [
        members,
        trainers,
        settings,
        payRes,
        fbRes,
        attRes,
        bioRes,
        notifRes
      ] = await Promise.all([
        getMemberProfiles(),
        getTrainers(),
        getNotificationSettings(),
        supabase.from("payment_submissions").select("*").order("submitted_at", { ascending: false }),
        supabase.from("feedback_entries").select("*").order("created_at", { ascending: false }),
        supabase.from("attendance_logs").select("*").order("check_in_time", { ascending: false }).limit(30),
        supabase.from("biometric_profiles").select("*"),
        supabase.from("notification_logs").select("*").order("dispatched_at", { ascending: false }).limit(200)
      ]);
      const payments = (payRes.data || []).map((r) => mapPaymentRow(r));
      const feedback = (fbRes.data || []).map((r) => mapFeedbackRow(r));
      const attendance = (attRes.data || []).map(
        (r) => mapAttendanceRow(r)
      );
      const biometrics = (bioRes.data || []).map(
        (r) => sanitizeBiometricRow(mapBiometricRow(r))
      );
      const notificationLogs = (notifRes.data || []).map(
        (r) => mapNotificationLogRow(r)
      );
      const currentMonth = (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
      const todayPrefix = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      const collectedThisMonthPkr = payments.filter((p) => p.status === "Approved" && p.billingMonth === currentMonth).reduce((acc, p) => acc + p.amountPkr, 0);
      const avgTrainerRating = trainers.length > 0 ? Number(
        (trainers.reduce((acc, t) => acc + t.rating, 0) / trainers.length).toFixed(2)
      ) : 0;
      const expiringSoonCount = members.filter(
        (m) => m.membershipActive !== false && computeDaysRemaining(m.subscriptionEndDate) <= settings.reminderDaysBefore
      ).length;
      res.json({
        metrics: {
          totalMembers: members.length,
          paidMembers: members.filter((m) => m.feeStatus === "Paid").length,
          pendingVerifications: payments.filter((p) => p.status === "Pending").length,
          overdueMembers: members.filter((m) => m.feeStatus === "Overdue").length,
          collectedThisMonthPkr,
          avgTrainerRating,
          openFeedbackCount: feedback.filter((f) => f.status !== "Resolved").length,
          todayCheckIns: attendance.filter((a) => a.checkInTime.startsWith(todayPrefix)).length,
          expiringSoonCount
        },
        members,
        payments,
        trainers,
        feedback,
        attendance,
        biometrics,
        notificationLogs,
        notificationSettings: settings
      });
    } catch (err) {
      next(err);
    }
  });
  app.get("/api/reception/overview", requireAuth, requireStaff, async (_req, res, next) => {
    try {
      await syncExpiredFeeStatuses();
      const supabase = getSupabaseAdmin();
      const [
        members,
        trainers,
        settings,
        bioRes,
        payRes,
        attRes,
        notifRes,
        resetRes
      ] = await Promise.all([
        getMemberProfiles(),
        getTrainers(),
        getNotificationSettings(),
        supabase.from("biometric_profiles").select("*"),
        supabase.from("payment_submissions").select("*").order("submitted_at", { ascending: false }),
        supabase.from("attendance_logs").select("*").order("check_in_time", { ascending: false }).limit(40),
        supabase.from("notification_logs").select("*").order("dispatched_at", { ascending: false }).limit(200),
        supabase.from("password_reset_requests").select("*").order("requested_at", { ascending: false })
      ]);
      const biometrics = (bioRes.data || []).map(
        (r) => sanitizeBiometricRow(mapBiometricRow(r))
      );
      const payments = (payRes.data || []).map((r) => mapPaymentRow(r));
      const attendance = (attRes.data || []).map(
        (r) => mapAttendanceRow(r)
      );
      const notificationLogs = (notifRes.data || []).map(
        (r) => mapNotificationLogRow(r)
      );
      const resetRequests = (resetRes.data || []).map(
        (r) => mapPasswordResetRow(r)
      );
      const sortedResetRequests = [...resetRequests].sort((a, b) => {
        if (a.status === "Pending" && b.status !== "Pending") return -1;
        if (a.status !== "Pending" && b.status === "Pending") return 1;
        return b.requestedAt.localeCompare(a.requestedAt);
      });
      const todayPrefix = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      const todayLogs = attendance.filter((a) => a.checkInTime.startsWith(todayPrefix));
      const enrolledCount = biometrics.filter((b) => b.enrollmentStatus === "Enrolled").length;
      const overdueMembers = members.filter((m) => m.feeStatus === "Overdue");
      const pendingMembers = members.filter((m) => m.feeStatus === "Pending Verification");
      const totalPendingDuesPkr = [...overdueMembers, ...pendingMembers].reduce(
        (acc, m) => acc + (m.monthlyFeePkr || 0),
        0
      );
      const expiringSoonCount = members.filter(
        (m) => m.membershipActive !== false && computeDaysRemaining(m.subscriptionEndDate) <= settings.reminderDaysBefore
      ).length;
      res.json({
        metrics: {
          todayCheckIns: todayLogs.length,
          biometricCheckInsToday: todayLogs.filter(
            (a) => a.verificationSource === "Biometric Scanner"
          ).length,
          enrolledMembers: enrolledCount,
          totalMembers: members.length,
          overdueCount: overdueMembers.length,
          pendingVerificationCount: pendingMembers.length,
          totalPendingDuesPkr,
          expiringSoonCount,
          pendingPasswordResets: sortedResetRequests.filter((r) => r.status === "Pending").length
        },
        members,
        biometrics,
        payments,
        attendance,
        trainers,
        notificationLogs,
        notificationSettings: settings,
        passwordResetRequests: sortedResetRequests
      });
    } catch (err) {
      next(err);
    }
  });
  app.post(
    "/api/reception/members",
    requireAuth,
    requireStaff,
    async (req, res, next) => {
      try {
        const {
          name,
          email,
          phone,
          membershipTier,
          discountPkr,
          discountReason,
          subscriptionEndDate,
          assignedTrainerId,
          emergencyContact,
          cnicLast4,
          staffNotes,
          password,
          biometricCapture
        } = req.body;
        if (!name?.trim() || !email?.trim() || !phone?.trim()) {
          res.status(400).json({ error: "Name, email, and phone are required." });
          return;
        }
        if (biometricCapture && !isValidHardwareBiometricSignal(biometricCapture.rawSignal, biometricCapture.credentialId)) {
          res.status(400).json({
            error: "Invalid or simulated biometric payload. Capture a live fingerprint directly from connected scanner hardware."
          });
          return;
        }
        const supabase = getSupabaseAdmin();
        const normalizedEmail = email.trim().toLowerCase();
        const { data: existingProfile } = await supabase.from("profiles").select("id").eq("email", normalizedEmail).maybeSingle();
        if (existingProfile) {
          res.status(409).json({ error: "A member with this email already exists." });
          return;
        }
        const initialPassword = password && password.length >= 6 ? password : createTemporaryPassword();
        const { data: createdAuth, error: createAuthError } = await supabase.auth.admin.createUser({
          email: normalizedEmail,
          password: initialPassword,
          email_confirm: true,
          user_metadata: { name: name.trim() }
        });
        if (createAuthError || !createdAuth.user) {
          res.status(400).json({
            error: createAuthError?.message || "Unable to provision auth user for member."
          });
          return;
        }
        const tier = membershipTier && TIER_FEES[membershipTier] ? membershipTier : "Official Package";
        const baseFee = TIER_FEES[tier];
        const parsedDiscount = Math.min(
          baseFee,
          Math.max(0, Math.round(Number(discountPkr) || 0))
        );
        const finalFee = Math.max(0, baseFee - parsedDiscount);
        const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
        const memberCode = await nextMemberCode();
        const resolvedEndDate = subscriptionEndDate?.trim() || addMonthsIso(today, planMonths(tier));
        const { data: insertedProfile, error: profErr } = await supabase.from("profiles").insert({
          id: createdAuth.user.id,
          member_code: memberCode,
          name: name.trim(),
          email: normalizedEmail,
          phone: phone.trim(),
          role: "member",
          membership_tier: tier,
          base_monthly_fee_pkr: baseFee,
          discount_pkr: parsedDiscount,
          discount_reason: parsedDiscount > 0 ? discountReason?.trim() || "Reception Desk Discount" : "",
          monthly_fee_pkr: finalFee,
          fee_status: "Overdue",
          fee_paid_through: "Unpaid",
          subscription_end_date: resolvedEndDate,
          join_date: today,
          assigned_trainer_id: assignedTrainerId?.trim() || null,
          emergency_contact: emergencyContact?.trim() || "",
          cnic_last4: cnicLast4 ? cnicLast4.replace(/\D/g, "").slice(-4) : "",
          membership_active: true,
          biometric_status: biometricCapture ? "Enrolled" : "Not Enrolled",
          biometric_finger_label: biometricCapture?.fingerLabel || null,
          staff_notes: staffNotes?.trim() || `Created at desk by ${req.authUser.name}`
        }).select("*").single();
        if (profErr || !insertedProfile) {
          await supabase.auth.admin.deleteUser(createdAuth.user.id);
          res.status(400).json({ error: profErr?.message || "Unable to save member profile." });
          return;
        }
        let createdBio;
        if (biometricCapture) {
          const tokenSource = (biometricCapture.rawSignal || biometricCapture.credentialId || "").trim();
          const now = (/* @__PURE__ */ new Date()).toISOString();
          const { data: bioRow, error: bioErr } = await supabase.from("biometric_profiles").insert({
            id: `bio-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
            member_id: createdAuth.user.id,
            member_code: memberCode,
            sensor_vendor: biometricCapture.sensorVendor || "ZKTeco SLK20R",
            finger_label: biometricCapture.fingerLabel || "Right Index",
            enrollment_status: "Enrolled",
            quality_score: typeof biometricCapture.qualityScore === "number" ? Math.min(100, Math.max(50, biometricCapture.qualityScore)) : 95,
            enrolled_at: now,
            enrolled_by: req.authUser.name,
            template_hash: hashBiometricSignal(tokenSource),
            hardware_serial: biometricCapture.hardwareSerial?.trim() || null,
            capture_protocol: biometricCapture.captureProtocol || "Local SDK Bridge",
            template_format: biometricCapture.templateFormat || "ISO-19794-2",
            credential_id: biometricCapture.credentialId?.trim() || null
          }).select("*").single();
          if (bioErr) throw new Error(bioErr.message);
          createdBio = mapBiometricRow(bioRow);
        }
        res.status(201).json({
          member: mapProfileRow(insertedProfile),
          ...createdBio ? { biometric: sanitizeBiometricRow(createdBio) } : {}
        });
      } catch (err) {
        next(err);
      }
    }
  );
  app.patch(
    "/api/reception/members/:memberId",
    requireAuth,
    requireStaff,
    async (req, res, next) => {
      try {
        const {
          name,
          phone,
          membershipTier,
          discountPkr,
          discountReason,
          subscriptionEndDate,
          assignedTrainerId,
          emergencyContact,
          cnicLast4,
          membershipActive,
          staffNotes
        } = req.body;
        const member = await getProfileById(req.params.memberId);
        if (!member || member.role !== "member") {
          res.status(404).json({ error: "Member profile not found." });
          return;
        }
        const nextTier = membershipTier && TIER_FEES[membershipTier] ? membershipTier : member.membershipTier;
        const baseFee = TIER_FEES[nextTier] || member.baseMonthlyFeePkr || 7e3;
        const nextDiscount = typeof discountPkr === "number" && !Number.isNaN(discountPkr) ? Math.min(baseFee, Math.max(0, Math.round(discountPkr))) : member.discountPkr || 0;
        const nextFee = Math.max(0, baseFee - nextDiscount);
        const patch = {
          membership_tier: nextTier,
          base_monthly_fee_pkr: baseFee,
          discount_pkr: nextDiscount,
          monthly_fee_pkr: nextFee
        };
        if (name?.trim()) patch.name = name.trim();
        if (phone?.trim()) patch.phone = phone.trim();
        if (typeof discountReason === "string") patch.discount_reason = discountReason.trim();
        if (typeof subscriptionEndDate === "string" && subscriptionEndDate.trim()) {
          patch.subscription_end_date = subscriptionEndDate.trim();
        }
        if (typeof assignedTrainerId === "string") {
          patch.assigned_trainer_id = assignedTrainerId.trim() || null;
        }
        if (typeof emergencyContact === "string") patch.emergency_contact = emergencyContact.trim();
        if (typeof cnicLast4 === "string") {
          patch.cnic_last4 = cnicLast4.replace(/\D/g, "").slice(-4);
        }
        if (typeof membershipActive === "boolean") patch.membership_active = membershipActive;
        if (typeof staffNotes === "string") patch.staff_notes = staffNotes.trim();
        const endChanged = typeof patch.subscription_end_date === "string" && patch.subscription_end_date !== member.subscriptionEndDate;
        const reactivated = membershipActive === true && member.membershipActive === false;
        if (endChanged || reactivated) {
          const effectiveEnd = patch.subscription_end_date || member.subscriptionEndDate || "";
          const todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
          patch.fee_status = effectiveEnd && effectiveEnd >= todayIso ? "Paid" : "Overdue";
          if (patch.fee_status === "Paid") patch.fee_paid_through = effectiveEnd.slice(0, 7);
        }
        const supabase = getSupabaseAdmin();
        const { data: updated, error } = await supabase.from("profiles").update(patch).eq("id", member.id).select("*").single();
        if (error) throw new Error(error.message);
        res.json({ member: mapProfileRow(updated) });
      } catch (err) {
        next(err);
      }
    }
  );
  app.post(
    "/api/reception/password-resets/:requestId/resolve",
    requireAuth,
    requireStaff,
    async (req, res, next) => {
      try {
        const { action, newPassword, resolutionNote } = req.body;
        if (action !== "reset" && action !== "dismiss") {
          res.status(400).json({ error: "Action must be reset or dismiss." });
          return;
        }
        const supabase = getSupabaseAdmin();
        const { data: resetRow, error: resetErr } = await supabase.from("password_reset_requests").select("*").eq("id", req.params.requestId).maybeSingle();
        if (resetErr) throw new Error(resetErr.message);
        if (!resetRow) {
          res.status(404).json({ error: "Password reset request not found." });
          return;
        }
        const resetReq = mapPasswordResetRow(resetRow);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        if (action === "dismiss") {
          const { data: dismissed, error: disErr } = await supabase.from("password_reset_requests").update({
            status: "Dismissed",
            resolved_at: now,
            resolved_by: req.authUser.name,
            resolution_note: resolutionNote?.trim() || "Dismissed by reception desk."
          }).eq("id", resetReq.id).select("*").single();
          if (disErr) throw new Error(disErr.message);
          res.json({ request: mapPasswordResetRow(dismissed) });
          return;
        }
        const member = await getProfileById(resetReq.memberId);
        if (!member || member.role !== "member") {
          res.status(404).json({ error: "Linked member profile not found." });
          return;
        }
        const candidate = newPassword?.trim() || "";
        if (candidate && candidate.length < 6) {
          res.status(400).json({ error: "Temporary password must be at least 6 characters." });
          return;
        }
        const temporaryPassword = candidate || createTemporaryPassword();
        const { error: authUpdErr } = await supabase.auth.admin.updateUserById(member.id, {
          password: temporaryPassword
        });
        if (authUpdErr) throw new Error(authUpdErr.message);
        const { data: updatedReq, error: reqUpdErr } = await supabase.from("password_reset_requests").update({
          status: "Completed",
          resolved_at: now,
          resolved_by: req.authUser.name,
          resolution_note: resolutionNote?.trim() || "Temporary password generated and issued by reception."
        }).eq("id", resetReq.id).select("*").single();
        if (reqUpdErr) throw new Error(reqUpdErr.message);
        res.json({
          request: mapPasswordResetRow(updatedReq),
          temporaryPassword,
          whatsappDeepLink: buildPasswordResetWhatsAppLink(member, temporaryPassword)
        });
      } catch (err) {
        next(err);
      }
    }
  );
  app.post(
    "/api/reception/members/:memberId/reset-password",
    requireAuth,
    requireStaff,
    async (req, res, next) => {
      try {
        const { newPassword, resolutionNote } = req.body;
        const member = await getProfileById(req.params.memberId);
        if (!member || member.role !== "member") {
          res.status(404).json({ error: "Member not found." });
          return;
        }
        const candidate = newPassword?.trim() || "";
        if (candidate && candidate.length < 6) {
          res.status(400).json({ error: "Temporary password must be at least 6 characters." });
          return;
        }
        const supabase = getSupabaseAdmin();
        const temporaryPassword = candidate || createTemporaryPassword();
        const { error: authUpdErr } = await supabase.auth.admin.updateUserById(member.id, {
          password: temporaryPassword
        });
        if (authUpdErr) throw new Error(authUpdErr.message);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const { data: pendingRow } = await supabase.from("password_reset_requests").select("*").eq("member_id", member.id).eq("status", "Pending").maybeSingle();
        let savedRequest;
        if (pendingRow) {
          const { data: updated, error: updErr } = await supabase.from("password_reset_requests").update({
            status: "Completed",
            resolved_at: now,
            resolved_by: req.authUser.name,
            resolution_note: resolutionNote?.trim() || "Password reset initiated by reception desk."
          }).eq("id", pendingRow.id).select("*").single();
          if (updErr) throw new Error(updErr.message);
          savedRequest = mapPasswordResetRow(updated);
        } else {
          const { data: inserted, error: insErr } = await supabase.from("password_reset_requests").insert({
            id: `pwr-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
            member_id: member.id,
            member_code: member.memberCode,
            member_name: member.name,
            email: member.email,
            phone_provided: member.phone,
            registered_phone: member.phone,
            note: resolutionNote?.trim() || "Staff-initiated member password reset.",
            status: "Completed",
            trigger_source: "Reception Initiated",
            requested_at: now,
            resolved_at: now,
            resolved_by: req.authUser.name,
            resolution_note: resolutionNote?.trim() || "Temporary password issued directly by reception."
          }).select("*").single();
          if (insErr) throw new Error(insErr.message);
          savedRequest = mapPasswordResetRow(inserted);
        }
        res.json({
          member,
          request: savedRequest,
          temporaryPassword,
          whatsappDeepLink: buildPasswordResetWhatsAppLink(member, temporaryPassword)
        });
      } catch (err) {
        next(err);
      }
    }
  );
  app.post(
    "/api/reception/biometric/enroll",
    requireAuth,
    requireStaff,
    async (req, res, next) => {
      try {
        const {
          memberId,
          sensorVendor,
          fingerLabel,
          rawSignal,
          qualityScore,
          hardwareSerial,
          captureProtocol,
          templateFormat,
          credentialId
        } = req.body;
        if (!memberId) {
          res.status(400).json({ error: "Member selection is required." });
          return;
        }
        if (!isValidHardwareBiometricSignal(rawSignal, credentialId)) {
          res.status(400).json({
            error: "Live fingerprint capture from physical scanner hardware is required. Connect Local SDK Bridge, WebUSB optical reader, or WebAuthn biometric sensor."
          });
          return;
        }
        const member = await getProfileById(memberId);
        if (!member || member.role !== "member") {
          res.status(404).json({ error: "Member not found." });
          return;
        }
        const supabase = getSupabaseAdmin();
        const tokenSource = (rawSignal || credentialId || "").trim();
        const templateHash = hashBiometricSignal(tokenSource);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const vendor = sensorVendor || "ZKTeco SLK20R";
        const finger = fingerLabel || "Right Index";
        const quality = typeof qualityScore === "number" ? Math.min(100, Math.max(50, qualityScore)) : 95;
        const { data: existing } = await supabase.from("biometric_profiles").select("*").eq("member_id", member.id).maybeSingle();
        let savedBioRow;
        if (existing) {
          const { data: updatedBio, error: updErr } = await supabase.from("biometric_profiles").update({
            sensor_vendor: vendor,
            finger_label: finger,
            enrollment_status: "Enrolled",
            quality_score: quality,
            enrolled_at: now,
            enrolled_by: req.authUser.name,
            template_hash: templateHash,
            hardware_serial: hardwareSerial?.trim() || existing.hardware_serial || null,
            capture_protocol: captureProtocol || "Local SDK Bridge",
            template_format: templateFormat || "ISO-19794-2",
            credential_id: credentialId?.trim() || existing.credential_id || null
          }).eq("member_id", member.id).select("*").single();
          if (updErr) throw new Error(updErr.message);
          savedBioRow = mapBiometricRow(updatedBio);
        } else {
          const { data: insertedBio, error: insErr } = await supabase.from("biometric_profiles").insert({
            id: `bio-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
            member_id: member.id,
            member_code: member.memberCode,
            sensor_vendor: vendor,
            finger_label: finger,
            enrollment_status: "Enrolled",
            quality_score: quality,
            enrolled_at: now,
            enrolled_by: req.authUser.name,
            template_hash: templateHash,
            hardware_serial: hardwareSerial?.trim() || null,
            capture_protocol: captureProtocol || "Local SDK Bridge",
            template_format: templateFormat || "ISO-19794-2",
            credential_id: credentialId?.trim() || null
          }).select("*").single();
          if (insErr) throw new Error(insErr.message);
          savedBioRow = mapBiometricRow(insertedBio);
        }
        const { data: updatedProf, error: profErr } = await supabase.from("profiles").update({
          biometric_status: "Enrolled",
          biometric_finger_label: finger
        }).eq("id", member.id).select("*").single();
        if (profErr) throw new Error(profErr.message);
        res.status(201).json({
          biometric: sanitizeBiometricRow(savedBioRow),
          member: mapProfileRow(updatedProf)
        });
      } catch (err) {
        next(err);
      }
    }
  );
  app.patch(
    "/api/reception/biometric/:memberId/status",
    requireAuth,
    requireStaff,
    async (req, res, next) => {
      try {
        const { enrollmentStatus } = req.body;
        if (enrollmentStatus !== "Enrolled" && enrollmentStatus !== "Suspended" && enrollmentStatus !== "Not Enrolled") {
          res.status(400).json({ error: "Invalid biometric enrollment status." });
          return;
        }
        const supabase = getSupabaseAdmin();
        const [{ data: updatedBio, error: bioErr }, { data: updatedMember, error: memErr }] = await Promise.all([
          supabase.from("biometric_profiles").update({ enrollment_status: enrollmentStatus }).eq("member_id", req.params.memberId).select("*").maybeSingle(),
          supabase.from("profiles").update({ biometric_status: enrollmentStatus }).eq("id", req.params.memberId).eq("role", "member").select("*").maybeSingle()
        ]);
        if (bioErr) throw new Error(bioErr.message);
        if (memErr) throw new Error(memErr.message);
        if (!updatedBio || !updatedMember) {
          res.status(404).json({ error: "Biometric profile not found." });
          return;
        }
        res.json({
          biometric: sanitizeBiometricRow(mapBiometricRow(updatedBio)),
          member: mapProfileRow(updatedMember)
        });
      } catch (err) {
        next(err);
      }
    }
  );
  async function executeHardwareBiometricVerification(params) {
    const {
      rawSignal,
      credentialId,
      deviceName,
      hardwareSerial,
      captureProtocol,
      zoneOrClass,
      matchConfidence,
      operatorName
    } = params;
    if (!isValidHardwareBiometricSignal(rawSignal, credentialId)) {
      return {
        status: 400,
        error: "No valid hardware fingerprint template received. Place finger on the physical scanner to capture a live biometric signal."
      };
    }
    const supabase = getSupabaseAdmin();
    let bioRowRaw = null;
    if (credentialId && credentialId.trim().length >= 16) {
      const { data } = await supabase.from("biometric_profiles").select("*").eq("credential_id", credentialId.trim()).maybeSingle();
      if (data) bioRowRaw = data;
    }
    if (!bioRowRaw && rawSignal && rawSignal.trim().length >= 16) {
      const candidateHash = hashBiometricSignal(rawSignal.trim());
      const { data } = await supabase.from("biometric_profiles").select("*").eq("template_hash", candidateHash).maybeSingle();
      if (data) bioRowRaw = data;
    }
    if (!bioRowRaw) {
      const resolvedDevice2 = hardwareSerial?.trim() ? `${deviceName?.trim() || "Biometric Scanner"} \xB7 ${hardwareSerial.trim()}` : deviceName?.trim() || "Main Gate Biometric Reader";
      const reason = "Fingerprint template did not match any enrolled member. Gate remains locked.";
      const doorCommand2 = await dispatchDoorCommandToController(
        buildDoorControllerCommand({
          decision: "DENY_LOCKED",
          memberCode: "UNKNOWN",
          deviceId: resolvedDevice2,
          reason
        })
      );
      const payload2 = {
        matched: false,
        member: null,
        biometric: null,
        attendanceEntry: null,
        pendingPayments: [],
        recentLogs: [],
        alertLevel: "unauthorized",
        alertMessage: reason,
        accessDecision: "DENY_LOCKED",
        doorLocked: true,
        doorCommand: doorCommand2,
        error: reason
      };
      biometricEventBus.emit("scan-verified", payload2);
      return { status: 404, error: reason, payload: payload2 };
    }
    const bioMatch = mapBiometricRow(bioRowRaw);
    const serialSuffixPre = hardwareSerial?.trim() || bioMatch.hardwareSerial;
    const baseDevicePre = deviceName?.trim() || bioMatch.sensorVendor;
    const protocolTagPre = captureProtocol || bioMatch.captureProtocol || "Hardware Reader";
    const resolvedDevicePre = serialSuffixPre ? `${baseDevicePre} \xB7 ${serialSuffixPre}` : baseDevicePre;
    const zoneLabelPre = zoneOrClass?.trim() || "Main Gate";
    if (bioMatch.enrollmentStatus !== "Enrolled") {
      const member2 = await getProfileById(bioMatch.memberId);
      const nowDeny = (/* @__PURE__ */ new Date()).toISOString();
      const reason = `Biometric access is currently ${bioMatch.enrollmentStatus} for ${bioMatch.memberCode}. Gate remains locked.`;
      const doorCommand2 = await dispatchDoorCommandToController(
        buildDoorControllerCommand({
          decision: "DENY_LOCKED",
          memberCode: bioMatch.memberCode,
          deviceId: resolvedDevicePre,
          reason
        })
      );
      let attendanceEntry2 = null;
      let recentLogs2 = [];
      if (member2) {
        const { data: denyAtt } = await supabase.from("attendance_logs").insert({
          id: `att-deny-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
          member_id: member2.id,
          member_name: member2.name,
          member_code: member2.memberCode,
          check_in_time: nowDeny,
          zone_or_class: zoneLabelPre,
          verified_by: `${operatorName} \xB7 ${protocolTagPre}`,
          verification_source: "Biometric Scanner",
          device_name: resolvedDevicePre,
          match_confidence: typeof matchConfidence === "number" ? Number(Math.min(99.9, Math.max(85, matchConfidence)).toFixed(1)) : 99,
          fee_status_at_check_in: member2.feeStatus,
          access_outcome: "Unauthorized - Biometric Suspended"
        }).select("*").maybeSingle();
        if (denyAtt) attendanceEntry2 = mapAttendanceRow(denyAtt);
        const { data: recentRows2 } = await supabase.from("attendance_logs").select("*").eq("member_id", member2.id).order("check_in_time", { ascending: false }).limit(6);
        recentLogs2 = (recentRows2 || []).map(
          (r) => mapAttendanceRow(r)
        );
      }
      const payload2 = {
        matched: true,
        member: member2,
        biometric: sanitizeBiometricRow(bioMatch),
        attendanceEntry: attendanceEntry2,
        pendingPayments: [],
        recentLogs: recentLogs2,
        alertLevel: "unauthorized",
        alertMessage: reason,
        accessDecision: "DENY_LOCKED",
        doorLocked: true,
        doorCommand: doorCommand2,
        error: reason
      };
      biometricEventBus.emit("scan-verified", payload2);
      return { status: 403, error: reason, payload: payload2 };
    }
    const member = await getProfileById(bioMatch.memberId);
    if (!member) {
      return { status: 404, error: "Linked member profile not found." };
    }
    if (isMembershipExpired(member)) {
      const nowExp = (/* @__PURE__ */ new Date()).toISOString();
      const gateEval2 = evaluateMemberGateAccess(member);
      const doorCommand2 = await dispatchDoorCommandToController(
        buildDoorControllerCommand({
          decision: "DENY_LOCKED",
          memberCode: member.memberCode,
          deviceId: resolvedDevicePre,
          reason: gateEval2.reason
        })
      );
      let attendanceEntry2 = null;
      const { data: expAtt } = await supabase.from("attendance_logs").insert({
        id: `att-deny-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
        member_id: member.id,
        member_name: member.name,
        member_code: member.memberCode,
        check_in_time: nowExp,
        zone_or_class: zoneLabelPre,
        verified_by: `${operatorName} \xB7 ${protocolTagPre}`,
        verification_source: "Biometric Scanner",
        device_name: resolvedDevicePre,
        match_confidence: typeof matchConfidence === "number" ? Number(Math.min(99.9, Math.max(85, matchConfidence)).toFixed(1)) : 99,
        fee_status_at_check_in: member.feeStatus,
        access_outcome: gateEval2.accessOutcome
      }).select("*").maybeSingle();
      if (expAtt) attendanceEntry2 = mapAttendanceRow(expAtt);
      const { data: recentRows2 } = await supabase.from("attendance_logs").select("*").eq("member_id", member.id).order("check_in_time", { ascending: false }).limit(6);
      const recentLogs2 = (recentRows2 || []).map(
        (r) => mapAttendanceRow(r)
      );
      const payload2 = {
        matched: true,
        member,
        biometric: sanitizeBiometricRow(bioMatch),
        attendanceEntry: attendanceEntry2,
        pendingPayments: [],
        recentLogs: recentLogs2,
        alertLevel: gateEval2.alertLevel,
        alertMessage: gateEval2.reason,
        accessDecision: "DENY_LOCKED",
        doorLocked: true,
        doorCommand: doorCommand2,
        error: gateEval2.reason
      };
      biometricEventBus.emit("scan-verified", payload2);
      return { status: 403, error: gateEval2.reason, payload: payload2 };
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    await supabase.from("biometric_profiles").update({ last_matched_at: now }).eq("id", bioMatch.id);
    bioMatch.lastMatchedAt = now;
    const confidence = typeof matchConfidence === "number" ? Number(Math.min(99.9, Math.max(85, matchConfidence)).toFixed(1)) : 99.1;
    const { data: pendingRows } = await supabase.from("payment_submissions").select("*").eq("member_id", member.id).eq("status", "Pending").order("submitted_at", { ascending: false });
    const pendingPayments = (pendingRows || []).map(
      (r) => mapPaymentRow(r)
    );
    let accessOutcome = "Granted";
    let alertLevel = "clear";
    let alertMessage = `Monthly fee is Paid through ${member.feePaidThrough}. Floor access cleared.`;
    if (member.feeStatus === "Pending Verification") {
      accessOutcome = "Granted with Due Alert";
      alertLevel = "pending_review";
      alertMessage = pendingPayments.length > 0 ? `${pendingPayments[0].method} slip (${pendingPayments[0].transactionRef}) awaiting staff verification.` : "Monthly fee is marked Pending Verification.";
    } else if (member.feeStatus === "Overdue") {
      accessOutcome = "Hold - Overdue";
      alertLevel = "overdue";
      alertMessage = `Monthly fee of PKR ${member.monthlyFeePkr.toLocaleString("en-PK")} is Overdue (last paid: ${member.feePaidThrough}).`;
    }
    const serialSuffix = hardwareSerial?.trim() || bioMatch.hardwareSerial;
    const baseDevice = deviceName?.trim() || bioMatch.sensorVendor;
    const protocolTag = captureProtocol || bioMatch.captureProtocol || "Hardware Reader";
    const resolvedDevice = serialSuffix ? `${baseDevice} \xB7 ${serialSuffix}` : baseDevice;
    const { data: attInserted, error: attErr } = await supabase.from("attendance_logs").insert({
      id: `att-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
      member_id: member.id,
      member_name: member.name,
      member_code: member.memberCode,
      check_in_time: now,
      zone_or_class: zoneOrClass?.trim() || "Main Gate",
      verified_by: `${operatorName} \xB7 ${protocolTag}`,
      verification_source: "Biometric Scanner",
      device_name: resolvedDevice,
      match_confidence: confidence,
      fee_status_at_check_in: member.feeStatus,
      access_outcome: accessOutcome
    }).select("*").single();
    if (attErr) throw new Error(attErr.message);
    const { data: recentRows } = await supabase.from("attendance_logs").select("*").eq("member_id", member.id).order("check_in_time", { ascending: false }).limit(6);
    const attendanceEntry = mapAttendanceRow(attInserted);
    const recentLogs = (recentRows || []).map(
      (r) => mapAttendanceRow(r)
    );
    const gateEval = evaluateMemberGateAccess(member);
    const doorCommand = await dispatchDoorCommandToController(
      buildDoorControllerCommand({
        decision: gateEval.decision,
        memberCode: member.memberCode,
        deviceId: resolvedDevice,
        reason: gateEval.reason
      })
    );
    const payload = {
      matched: true,
      member,
      biometric: sanitizeBiometricRow(bioMatch),
      attendanceEntry,
      pendingPayments,
      recentLogs,
      alertLevel,
      alertMessage,
      accessDecision: gateEval.decision,
      doorLocked: gateEval.decision !== "ALLOW_UNLOCK",
      doorCommand
    };
    biometricEventBus.emit("scan-verified", payload);
    return { status: 201, payload };
  }
  app.post(
    "/api/reception/biometric/verify",
    requireAuth,
    requireStaff,
    async (req, res, next) => {
      try {
        const {
          rawSignal,
          credentialId,
          deviceName,
          hardwareSerial,
          captureProtocol,
          zoneOrClass,
          matchConfidence
        } = req.body;
        const outcome = await executeHardwareBiometricVerification({
          rawSignal,
          credentialId,
          deviceName,
          hardwareSerial,
          captureProtocol,
          zoneOrClass,
          matchConfidence,
          operatorName: req.authUser.name
        });
        if ("error" in outcome) {
          res.status(outcome.status).json(
            "payload" in outcome && outcome.payload ? outcome.payload : { error: outcome.error }
          );
          return;
        }
        res.status(201).json(outcome.payload);
      } catch (err) {
        next(err);
      }
    }
  );
  app.post("/api/reception/biometric/hardware-push", async (req, res, next) => {
    try {
      const configuredKey = process.env.HARDWARE_AGENT_KEY;
      const providedKey = req.header("X-Hardware-Agent-Key");
      const authHeader = req.header("Authorization");
      let operatorName = "Hardware Terminal Daemon";
      let authorized = false;
      const isMatchingHardwareKey = (() => {
        if (!configuredKey || !providedKey) return false;
        const expected = Buffer.from(configuredKey, "utf8");
        const received = Buffer.from(providedKey, "utf8");
        return expected.length === received.length && crypto4.timingSafeEqual(expected, received);
      })();
      if (isMatchingHardwareKey) {
        authorized = true;
      } else if (authHeader?.startsWith("Bearer ")) {
        try {
          const user = await resolveUserFromToken(authHeader.slice(7).trim());
          if (user && (user.role === "reception" || user.role === "admin")) {
            authorized = true;
            operatorName = user.name;
          }
        } catch {
          authorized = false;
        }
      }
      if (!authorized) {
        res.status(401).json({ error: "Unauthorized hardware terminal push." });
        return;
      }
      const { rawSignal, credentialId, deviceName, hardwareSerial, zoneOrClass, matchConfidence } = req.body;
      const outcome = await executeHardwareBiometricVerification({
        rawSignal,
        credentialId,
        deviceName,
        hardwareSerial,
        captureProtocol: "Local SDK Bridge",
        zoneOrClass,
        matchConfidence,
        operatorName
      });
      if ("error" in outcome) {
        res.status(outcome.status).json(
          "payload" in outcome && outcome.payload ? outcome.payload : { error: outcome.error }
        );
        return;
      }
      res.status(201).json(outcome.payload);
    } catch (err) {
      next(err);
    }
  });
  app.post("/api/access/verify-gate", async (req, res, next) => {
    try {
      const configuredKey = process.env.HARDWARE_AGENT_KEY;
      const providedKey = req.header("X-Hardware-Agent-Key");
      const authHeader = req.header("Authorization");
      let operatorName = "Entrance Gate Worker";
      let authorized = false;
      if (configuredKey && providedKey) {
        const expected = Buffer.from(configuredKey, "utf8");
        const received = Buffer.from(providedKey, "utf8");
        if (expected.length === received.length && crypto4.timingSafeEqual(expected, received)) {
          authorized = true;
        }
      }
      if (!authorized && authHeader?.startsWith("Bearer ")) {
        try {
          const user = await resolveUserFromToken(authHeader.slice(7).trim());
          if (user && (user.role === "reception" || user.role === "admin")) {
            authorized = true;
            operatorName = user.name;
          }
        } catch {
          authorized = false;
        }
      }
      if (!authorized) {
        res.status(401).json({ error: "Unauthorized entrance gate controller request." });
        return;
      }
      const {
        memberId,
        memberCode,
        rawSignal,
        credentialId,
        biometricType,
        deviceName,
        hardwareSerial,
        captureProtocol,
        zoneOrClass,
        matchConfidence
      } = req.body || {};
      const result = await verifyEntranceGateAccess({
        memberId,
        memberCode,
        rawSignal,
        credentialId,
        biometricType,
        deviceName,
        hardwareSerial,
        captureProtocol,
        zoneOrClass,
        matchConfidence,
        operatorName
      });
      biometricEventBus.emit("gate-access-event", result);
      if (result.matched && result.member && result.attendanceEntry) {
        biometricEventBus.emit("scan-verified", result);
      }
      res.status(result.accessDecision === "ALLOW_UNLOCK" ? 200 : 403).json(result);
    } catch (err) {
      next(err);
    }
  });
  app.get("/api/reception/biometric/stream", async (req, res) => {
    const queryToken = typeof req.query.token === "string" ? req.query.token : "";
    const bearer = req.header("Authorization")?.replace(/^Bearer\s+/i, "") || queryToken;
    if (!bearer) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    try {
      const user = await resolveUserFromToken(bearer);
      if (!user) {
        res.status(401).json({ error: "Invalid session token." });
        return;
      }
      if (user.role !== "reception" && user.role !== "admin") {
        res.status(403).json({ error: "Staff clearance required." });
        return;
      }
    } catch {
      res.status(401).json({ error: "Invalid session token." });
      return;
    }
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    const onVerified = (payload) => {
      res.write(`event: scan-verified
data: ${JSON.stringify(payload)}

`);
    };
    biometricEventBus.on("scan-verified", onVerified);
    const keepAlive = setInterval(() => {
      res.write(": keepalive\n\n");
    }, 2e4);
    req.on("close", () => {
      clearInterval(keepAlive);
      biometricEventBus.off("scan-verified", onVerified);
    });
  });
  app.post(
    "/api/admin/payments/:paymentId/review",
    requireAuth,
    requireStaff,
    async (req, res, next) => {
      try {
        const { action, adminRemark } = req.body;
        if (action !== "approve" && action !== "reject") {
          res.status(400).json({ error: "Action must be approve or reject." });
          return;
        }
        const supabase = getSupabaseAdmin();
        const { data: payRow, error: payFetchErr } = await supabase.from("payment_submissions").select("*").eq("id", req.params.paymentId).maybeSingle();
        if (payFetchErr) throw new Error(payFetchErr.message);
        if (!payRow) {
          res.status(404).json({ error: "Payment submission not found." });
          return;
        }
        const payment = mapPaymentRow(payRow);
        const remarkText = adminRemark?.trim() || (action === "approve" ? "Payment verified and credited." : "Transaction ID could not be matched. Please re-upload clear receipt.");
        const { data: updatedPay, error: payUpdErr } = await supabase.from("payment_submissions").update({
          status: action === "approve" ? "Approved" : "Rejected",
          reviewed_at: (/* @__PURE__ */ new Date()).toISOString(),
          reviewed_by: req.authUser.name,
          admin_remark: remarkText
        }).eq("id", payment.id).select("*").single();
        if (payUpdErr) throw new Error(payUpdErr.message);
        let whatsappConfirmation = null;
        const member = await getProfileById(payment.memberId);
        if (member) {
          if (action === "approve") {
            const nextEnd = nextDueDate(member.subscriptionEndDate, member.membershipTier);
            const { error: memberUpdErr } = await supabase.from("profiles").update({
              fee_status: "Paid",
              fee_paid_through: payment.billingMonth,
              subscription_end_date: nextEnd,
              membership_active: true
            }).eq("id", member.id);
            if (memberUpdErr) throw new Error(memberUpdErr.message);
            try {
              whatsappConfirmation = await sendPaymentConfirmationViaBaileys({
                member,
                amountPkr: payment.amountPkr,
                method: payment.method,
                transactionRef: payment.transactionRef,
                billingMonth: payment.billingMonth,
                subscriptionEndDate: nextEnd,
                confirmedBy: req.authUser.name
              });
            } catch (confirmErr) {
              console.error(
                "[Baileys] Payment confirmation failed after approval:",
                confirmErr instanceof Error ? confirmErr.message : confirmErr
              );
            }
          } else {
            const { error: rejectUpdErr } = await supabase.from("profiles").update({ fee_status: "Overdue" }).eq("id", member.id);
            if (rejectUpdErr) throw new Error(rejectUpdErr.message);
          }
        }
        res.json({
          payment: mapPaymentRow(updatedPay),
          whatsappConfirmation
        });
      } catch (err) {
        next(err);
      }
    }
  );
  app.post(
    "/api/admin/members/:memberId/fee-status",
    requireAuth,
    requireStaff,
    async (req, res, next) => {
      try {
        const { feeStatus, recordCashPayment, paymentMethod, transactionRef } = req.body;
        const member = await getProfileById(req.params.memberId);
        if (!member || member.role !== "member") {
          res.status(404).json({ error: "Member not found." });
          return;
        }
        const supabase = getSupabaseAdmin();
        const currentMonth = (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
        const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
        if (recordCashPayment) {
          const method = paymentMethod || "Cash";
          const nextEnd = nextDueDate(member.subscriptionEndDate, member.membershipTier);
          const now = (/* @__PURE__ */ new Date()).toISOString();
          const recordedRef = transactionRef?.trim() || `${method === "Cash" ? "CASH-DESK" : "DESK-REF"}-${Date.now().toString().slice(-6)}`;
          const { error: cashInsertErr } = await supabase.from("payment_submissions").insert({
            id: `pay-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
            member_id: member.id,
            member_name: member.name,
            member_code: member.memberCode,
            membership_tier: member.membershipTier,
            billing_month: currentMonth,
            amount_pkr: member.monthlyFeePkr,
            method,
            transaction_ref: recordedRef,
            receipt_url: null,
            receipt_file_name: null,
            notes: `Recorded at Reception/Admin Desk by ${req.authUser.name}.`,
            status: "Approved",
            submitted_at: now,
            reviewed_at: now,
            reviewed_by: req.authUser.name,
            admin_remark: "Verified directly at FitBase Reception Desk."
          });
          if (cashInsertErr) throw new Error(cashInsertErr.message);
          const { data: updatedProf, error: profErr } = await supabase.from("profiles").update({
            fee_status: "Paid",
            fee_paid_through: currentMonth,
            subscription_end_date: nextEnd,
            membership_active: true
          }).eq("id", member.id).select("*").single();
          if (profErr) throw new Error(profErr.message);
          let whatsappConfirmation = null;
          try {
            whatsappConfirmation = await sendPaymentConfirmationViaBaileys({
              member,
              amountPkr: member.monthlyFeePkr,
              method,
              transactionRef: recordedRef,
              billingMonth: currentMonth,
              subscriptionEndDate: nextEnd,
              confirmedBy: req.authUser.name
            });
          } catch (confirmErr) {
            console.error(
              "[Baileys] Payment confirmation failed after desk payment:",
              confirmErr instanceof Error ? confirmErr.message : confirmErr
            );
          }
          res.json({
            member: mapProfileRow(updatedProf),
            whatsappConfirmation
          });
          return;
        }
        if (feeStatus) {
          const patch = { fee_status: feeStatus };
          if (feeStatus === "Paid") {
            patch.fee_paid_through = currentMonth;
          }
          const { data: updatedProf, error: profErr } = await supabase.from("profiles").update(patch).eq("id", member.id).select("*").single();
          if (profErr) throw new Error(profErr.message);
          const updatedMember = mapProfileRow(updatedProf);
          let whatsappConfirmation = null;
          if (feeStatus === "Paid" && member.feeStatus !== "Paid") {
            try {
              whatsappConfirmation = await sendPaymentConfirmationViaBaileys({
                member: updatedMember,
                amountPkr: updatedMember.monthlyFeePkr,
                method: "Cash",
                transactionRef: `STATUS-CONF-${Date.now().toString().slice(-6)}`,
                billingMonth: currentMonth,
                subscriptionEndDate: updatedMember.subscriptionEndDate,
                confirmedBy: req.authUser.name
              });
            } catch (confirmErr) {
              console.error(
                "[Baileys] Payment confirmation failed after fee-status Paid update:",
                confirmErr instanceof Error ? confirmErr.message : confirmErr
              );
            }
          }
          res.json({ member: updatedMember, whatsappConfirmation });
          return;
        }
        res.json({ member });
      } catch (err) {
        next(err);
      }
    }
  );
  app.get("/api/staff/whatsapp/status", requireAuth, requireStaff, (_req, res) => {
    res.json(getBaileysStatus());
  });
  app.post("/api/staff/whatsapp/connect", requireAuth, requireStaff, async (_req, res, next) => {
    try {
      const status = await connectBaileys();
      res.json(status);
    } catch (err) {
      next(err);
    }
  });
  app.post("/api/staff/whatsapp/disconnect", requireAuth, requireStaff, async (req, res, next) => {
    try {
      const { clearSession } = req.body || {};
      const status = await disconnectBaileys(Boolean(clearSession));
      res.json(status);
    } catch (err) {
      next(err);
    }
  });
  app.post(
    "/api/staff/notifications/run-sweep",
    requireAuth,
    requireStaff,
    async (_req, res, next) => {
      try {
        const result = await runExpirationSweep("Manual Run");
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );
  app.post(
    "/api/staff/notifications/send-two-day-reminders",
    requireAuth,
    requireStaff,
    async (req, res, next) => {
      try {
        const { forceResendToday } = req.body || {};
        const result = await sendTwoDayExpirationRemindersViaBaileys({
          triggerType: "Manual Run",
          forceResendToday: Boolean(forceResendToday)
        });
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );
  app.post(
    "/api/staff/notifications/send/:memberId",
    requireAuth,
    requireStaff,
    async (req, res, next) => {
      try {
        const member = await getProfileById(req.params.memberId);
        if (!member || member.role !== "member") {
          res.status(404).json({ error: "Member not found." });
          return;
        }
        const settings = await getNotificationSettings();
        const endDate = member.subscriptionEndDate || addDaysIso(member.joinDate, 30);
        const daysRemaining = computeDaysRemaining(endDate);
        const log = await dispatchWhatsAppReminder(member, daysRemaining, "Manual Run", settings);
        res.status(201).json({ log, whatsappDeepLink: log.whatsappDeepLink || "" });
      } catch (err) {
        next(err);
      }
    }
  );
  app.patch(
    "/api/staff/notifications/settings",
    requireAuth,
    requireStaff,
    async (req, res, next) => {
      try {
        const { reminderDaysBefore, dailyCronTime, whatsappEnabled } = req.body;
        const current = await getNotificationSettings();
        const nextReminder = typeof reminderDaysBefore === "number" && !Number.isNaN(reminderDaysBefore) ? Math.min(30, Math.max(1, Math.round(reminderDaysBefore))) : current.reminderDaysBefore;
        const nextCron = typeof dailyCronTime === "string" && /^\d{2}:\d{2}$/.test(dailyCronTime.trim()) ? dailyCronTime.trim() : current.dailyCronTime;
        const nextWa = typeof whatsappEnabled === "boolean" ? whatsappEnabled : current.whatsappEnabled;
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase.from("notification_settings").upsert({
          id: 1,
          reminder_days_before: nextReminder,
          daily_cron_time: nextCron,
          whatsapp_enabled: nextWa,
          last_sweep_at: current.lastSweepAt,
          last_sweep_matched_count: current.lastSweepMatchedCount
        }).select("*").single();
        if (error) throw new Error(error.message);
        res.json({ settings: mapNotificationSettingsRow(data) });
      } catch (err) {
        next(err);
      }
    }
  );
  app.post(
    "/api/admin/members/:memberId/checkin",
    requireAuth,
    requireStaff,
    async (req, res, next) => {
      try {
        const member = await getProfileById(req.params.memberId);
        if (!member || member.role !== "member") {
          res.status(404).json({ error: "Member not found." });
          return;
        }
        if (isMembershipExpired(member)) {
          res.status(403).json({ error: "Membership Expired." });
          return;
        }
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase.from("attendance_logs").insert({
          id: `att-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
          member_id: member.id,
          member_name: member.name,
          member_code: member.memberCode,
          check_in_time: (/* @__PURE__ */ new Date()).toISOString(),
          zone_or_class: "Main Gym Floor",
          verified_by: `${req.authUser.name} (Front Desk)`,
          verification_source: "Front Desk Manual",
          fee_status_at_check_in: member.feeStatus,
          access_outcome: member.feeStatus === "Paid" ? "Granted" : member.feeStatus === "Pending Verification" ? "Granted with Due Alert" : "Hold - Overdue"
        }).select("*").single();
        if (error) throw new Error(error.message);
        res.status(201).json({ entry: mapAttendanceRow(data) });
      } catch (err) {
        next(err);
      }
    }
  );
  app.post("/api/admin/trainers", requireAuth, requireAdmin, async (req, res, next) => {
    try {
      const body = req.body;
      if (!body.name?.trim() || !body.specialty?.trim()) {
        res.status(400).json({ error: "Trainer name and specialty are required." });
        return;
      }
      const validKeys = [
        "coach_bilal",
        "coach_ayesha",
        "coach_zohaib",
        "coach_nadia",
        "default"
      ];
      const portraitKey = body.portraitKey && validKeys.includes(body.portraitKey) ? body.portraitKey : "default";
      const supabase = getSupabaseAdmin();
      const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      const { data, error } = await supabase.from("trainers").insert({
        id: `trn-${Date.now()}-${crypto4.randomBytes(2).toString("hex")}`,
        name: body.name.trim(),
        specialty: body.specialty.trim(),
        certifications: body.certifications?.trim() || "Certified FitBase Coach",
        experience_years: Math.max(0, Math.round(Number(body.experienceYears ?? 1))),
        portrait_key: portraitKey,
        portrait_url: body.portraitUrl?.trim() || null,
        active_clients: Math.max(0, Math.round(Number(body.activeClients ?? 0))),
        sessions_this_month: Math.max(0, Math.round(Number(body.sessionsThisMonth ?? 0))),
        attendance_completion_rate: Math.min(
          100,
          Math.max(0, Math.round(Number(body.attendanceCompletionRate ?? 100)))
        ),
        client_retention_rate: Math.min(
          100,
          Math.max(0, Math.round(Number(body.clientRetentionRate ?? 100)))
        ),
        rating: Number(Math.min(5, Math.max(1, Number(body.rating ?? 5))).toFixed(1)),
        bio: body.bio?.trim() || "",
        admin_review_note: body.adminReviewNote?.trim() || "Added by FitBase Management.",
        last_evaluated_at: today
      }).select("*").single();
      if (error) throw new Error(error.message);
      res.status(201).json({ trainer: mapTrainerRow(data) });
    } catch (err) {
      next(err);
    }
  });
  app.patch(
    "/api/admin/trainers/:trainerId",
    requireAuth,
    requireAdmin,
    async (req, res, next) => {
      try {
        const body = req.body;
        const supabase = getSupabaseAdmin();
        const { data: existingRow, error: fetchErr } = await supabase.from("trainers").select("*").eq("id", req.params.trainerId).maybeSingle();
        if (fetchErr) throw new Error(fetchErr.message);
        if (!existingRow) {
          res.status(404).json({ error: "Trainer record not found." });
          return;
        }
        const patch = {
          last_evaluated_at: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
        };
        if (typeof body.name === "string" && body.name.trim()) patch.name = body.name.trim();
        if (typeof body.specialty === "string" && body.specialty.trim()) {
          patch.specialty = body.specialty.trim();
        }
        if (typeof body.certifications === "string") {
          patch.certifications = body.certifications.trim();
        }
        if (typeof body.experienceYears === "number" && !Number.isNaN(body.experienceYears)) {
          patch.experience_years = Math.max(0, Math.round(body.experienceYears));
        }
        if (body.portraitKey) {
          patch.portrait_key = body.portraitKey;
        }
        if (body.portraitUrl !== void 0) {
          patch.portrait_url = body.portraitUrl?.trim() || null;
        }
        if (typeof body.activeClients === "number" && !Number.isNaN(body.activeClients)) {
          patch.active_clients = Math.max(0, Math.round(body.activeClients));
        }
        if (typeof body.sessionsThisMonth === "number" && !Number.isNaN(body.sessionsThisMonth)) {
          patch.sessions_this_month = Math.max(0, Math.round(body.sessionsThisMonth));
        }
        if (typeof body.attendanceCompletionRate === "number" && !Number.isNaN(body.attendanceCompletionRate)) {
          patch.attendance_completion_rate = Math.min(
            100,
            Math.max(0, Math.round(body.attendanceCompletionRate))
          );
        }
        if (typeof body.clientRetentionRate === "number" && !Number.isNaN(body.clientRetentionRate)) {
          patch.client_retention_rate = Math.min(
            100,
            Math.max(0, Math.round(body.clientRetentionRate))
          );
        }
        if (typeof body.rating === "number" && !Number.isNaN(body.rating)) {
          patch.rating = Number(Math.min(5, Math.max(1, body.rating)).toFixed(1));
        }
        if (typeof body.bio === "string") patch.bio = body.bio.trim();
        if (typeof body.adminReviewNote === "string") {
          patch.admin_review_note = body.adminReviewNote.trim();
        }
        const { data: updated, error: updErr } = await supabase.from("trainers").update(patch).eq("id", req.params.trainerId).select("*").single();
        if (updErr) throw new Error(updErr.message);
        if (typeof patch.name === "string") {
          await supabase.from("gym_classes").update({ trainer_name: patch.name }).eq("trainer_id", req.params.trainerId);
        }
        res.json({ trainer: mapTrainerRow(updated) });
      } catch (err) {
        next(err);
      }
    }
  );
  app.delete(
    "/api/admin/trainers/:trainerId",
    requireAuth,
    requireAdmin,
    async (req, res, next) => {
      try {
        const supabase = getSupabaseAdmin();
        const { data: deleted, error } = await supabase.from("trainers").delete().eq("id", req.params.trainerId).select("id");
        if (error) throw new Error(error.message);
        if (!deleted || deleted.length === 0) {
          res.status(404).json({ error: "Trainer record not found." });
          return;
        }
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );
  app.patch(
    "/api/admin/feedback/:feedbackId",
    requireAuth,
    requireAdmin,
    async (req, res, next) => {
      try {
        const { status, adminReply } = req.body;
        const patch = {
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        if (status === "Open" || status === "In Review" || status === "Resolved") {
          patch.status = status;
        }
        if (typeof adminReply === "string") {
          patch.admin_reply = adminReply.trim();
        }
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase.from("feedback_entries").update(patch).eq("id", req.params.feedbackId).select("*").maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) {
          res.status(404).json({ error: "Feedback record not found." });
          return;
        }
        res.json({ entry: mapFeedbackRow(data) });
      } catch (err) {
        next(err);
      }
    }
  );
  const checkDailyCron = async (fromVercelCron = false) => {
    if (!isSupabaseConfigured()) return;
    try {
      const settings = await getNotificationSettings();
      const now = /* @__PURE__ */ new Date();
      const today = now.toISOString().slice(0, 10);
      const currentHm = now.toTimeString().slice(0, 5);
      const targetHm = settings.dailyCronTime || "08:00";
      const alreadySweptToday = settings.lastSweepAt?.startsWith(today);
      if (!alreadySweptToday && (fromVercelCron || currentHm >= targetHm)) {
        const handledByTwoDay = /* @__PURE__ */ new Set();
        if (settings.whatsappEnabled && !IS_VERCEL) {
          try {
            const twoDayRes = await sendTwoDayExpirationRemindersViaBaileys({
              triggerType: "Daily Cron"
            });
            for (const item of twoDayRes.results) {
              handledByTwoDay.add(item.memberId);
            }
          } catch (twoDayErr) {
            console.error(
              "[Cron] Two-day Baileys reminder sweep failed:",
              twoDayErr instanceof Error ? twoDayErr.message : twoDayErr
            );
          }
        }
        await runExpirationSweep("Daily Cron", { skipMemberIds: handledByTwoDay });
      }
    } catch (cronErr) {
      console.error("[Cron] Daily sweep tick failed:", cronErr instanceof Error ? cronErr.message : cronErr);
    }
  };
  app.get("/api/cron/sweep", async (req, res) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.header("Authorization") !== `Bearer ${secret}`) {
      res.status(401).json({ error: "Unauthorized." });
      return;
    }
    await checkDailyCron(true);
    res.json({ ok: true });
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });
  app.use((err, _req, res, _next) => {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    if (err instanceof Error) {
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: "Unexpected server error." });
  });
  if (IS_VERCEL) {
    return app;
  }
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path3.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path3.join(distDir, "index.html"));
    });
  }
  void checkDailyCron();
  setInterval(() => {
    void checkDailyCron();
  }, 6e4);
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`FitBase Fitness Center server running on http://0.0.0.0:${PORT}`);
    if (hasSavedBaileysSession()) {
      console.log("[Baileys] Saved WhatsApp session detected \u2014 auto-reconnecting...");
      void connectBaileys().catch((err) => {
        console.error("[Baileys] Auto-reconnect failed:", err instanceof Error ? err.message : err);
      });
    }
  });
  return app;
}
var appReady = startServer().catch((err) => {
  console.error("[Server] Fatal startup error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
async function handler(req, res) {
  const app = await appReady;
  app(req, res);
}
export {
  handler as default
};
