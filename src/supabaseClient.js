import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !key) {
  // eslint-disable-next-line no-console
  console.error(
    "Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. Add them to your .env file (see .env.example)."
  );
}

export const supabase = createClient(url, key, {
  // Keep the signed-in session: every request and the realtime socket must
  // carry the user's JWT, otherwise RLS sees role anon and denies everything.
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
