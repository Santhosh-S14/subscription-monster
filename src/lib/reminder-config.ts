import "server-only";

export function reminderConfig() {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") return null;
  const {
    RESEND_API_KEY,
    REMINDER_FROM_EMAIL,
    SUPABASE_SERVICE_ROLE_KEY,
    NEXT_PUBLIC_SUPABASE_URL,
    APP_URL,
    CRON_SECRET,
  } = process.env;
  if (
    !RESEND_API_KEY ||
    !REMINDER_FROM_EMAIL ||
    !SUPABASE_SERVICE_ROLE_KEY ||
    !NEXT_PUBLIC_SUPABASE_URL ||
    !APP_URL ||
    !CRON_SECRET
  )
    return null;
  try {
    if (new URL(APP_URL).protocol !== "https:") return null;
  } catch {
    return null;
  }
  return {
    apiKey: RESEND_API_KEY,
    from: REMINDER_FROM_EMAIL,
    serviceKey: SUPABASE_SERVICE_ROLE_KEY,
    supabaseUrl: NEXT_PUBLIC_SUPABASE_URL,
    appUrl: APP_URL,
  };
}
