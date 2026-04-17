import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * A separate Supabase client used ONLY for the admin invite flow.
 * persistSession is false so calling signUp() on this client
 * does NOT replace the admin's active session on the main client.
 *
 * NOTE: For this to work without email confirmation, disable
 * "Confirm email" in Supabase Dashboard → Auth → Providers → Email.
 * (Already recommended for dev in the Phase 0 lessons.)
 */
export const adminAuthClient = createClient(url ?? "", anonKey ?? "", {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});
