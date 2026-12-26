import { createClient } from "@supabase/supabase-js";
import { env } from "../env";
import { clearRecovery, isRecoveryPending, isRecoveryUrl, markRecovery } from "../recovery";

// Read before the client consumes the URL; PASSWORD_RECOVERY fires too late to stop the first session check.
const opensRecoveryLink =
  typeof window !== "undefined" && isRecoveryUrl(window.location.href) && !isRecoveryPending();

/**
 * Supabase client initialized for:
 * 1. Real Supabase Auth session management and token refreshes
 * 2. Supabase Realtime subscriptions
 * 3. Supabase Storage uploads
 */
export const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: typeof window !== "undefined" ? window.localStorage : undefined,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

if (opensRecoveryLink) {
  markRecovery();
  // A rejected link must not lock out a session that was already there.
  void supabase.auth.initialize().then(({ error }) => {
    if (error) clearRecovery();
  });
}
