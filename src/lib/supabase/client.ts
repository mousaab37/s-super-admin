import { createClient } from "@supabase/supabase-js";
import { env } from "../env";

console.log("[Supabase Client] Initializing Supabase client with URL:", env.SUPABASE_URL);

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

console.log("[Supabase Client] Supabase client initialized successfully.");
