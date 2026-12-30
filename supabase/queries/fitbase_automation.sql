-- FitBase Fitness Center — Automation SQL Queries
-- Run in Supabase Dashboard -> SQL Editor

-- 1. SUBSCRIPTION EXPIRY AUTOMATION:
-- Members whose subscription expires in EXACTLY 2 days (skipping anyone already reminded today)
SELECT
  id,
  member_code,
  name,
  email,
  phone,
  membership_tier,
  monthly_fee_pkr,
  fee_status,
  subscription_end_date,
  last_reminder_sent_at
FROM public.profiles
WHERE role = 'member'
  AND membership_active = true
  AND subscription_end_date = (CURRENT_DATE + INTERVAL '2 days')::date
  AND (
    last_reminder_sent_at IS NULL
    OR last_reminder_sent_at::date < CURRENT_DATE
  )
ORDER BY member_code ASC;

-- 2. AUDIT REMINDER & PAYMENT CONFIRMATION LOGS (Baileys WhatsApp)
SELECT
  id,
  member_code,
  member_name,
  phone,
  provider,
  delivery_status,
  provider_message_id,
  days_remaining,
  subscription_end_date,
  dispatched_at,
  trigger_type
FROM public.notification_logs
ORDER BY dispatched_at DESC
LIMIT 50;

-- 3. BIOMETRIC ACCESS CONTROL AUDIT:
-- Denied / Unauthorized entrance attempts at the door or turnstile
SELECT
  id,
  member_code,
  member_name,
  check_in_time,
  zone_or_class,
  device_name,
  fee_status_at_check_in,
  access_outcome,
  match_confidence,
  verified_by
FROM public.attendance_logs
WHERE access_outcome ILIKE 'Denied%'
   OR access_outcome ILIKE 'Unauthorized%'
   OR access_outcome ILIKE 'Hold%'
ORDER BY check_in_time DESC
LIMIT 50;
