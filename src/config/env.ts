// Public runtime configuration. Expo inlines EXPO_PUBLIC_* variables at build time; they are
// visible in the app bundle, so only publishable values belong here. See .env.example.

const flag = (v: string | undefined) => v === "1" || v?.toLowerCase() === "true";

export const env = {
  // Each variable must be read with a literal `process.env.EXPO_PUBLIC_…` for inlining to work.
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "",
  supabasePublishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "",
  syncEnabled: flag(process.env.EXPO_PUBLIC_SYNC_ENABLED),
} as const;

/** Cloud sync runs only when explicitly enabled and fully configured. The app never needs it. */
export function isCloudConfigured(e: { supabaseUrl: string; supabasePublishableKey: string; syncEnabled: boolean } = env) {
  return e.syncEnabled && /^https:\/\/.+/.test(e.supabaseUrl) && e.supabasePublishableKey.length > 0;
}
