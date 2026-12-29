import { createClient } from "@supabase/supabase-js";

export function hasSupabaseConfig() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

export function assertDatabaseTargetAllowed(url: string) {
  const host = new URL(url).hostname;
  const production = "mwjppmmhsddaixqkoyxc.supabase.co";
  if (process.env.VERCEL_ENV === "production") {
    if (host !== production) throw new Error("Unexpected production database target.");
  } else {
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(host);
    const ref = process.env.DEVELOPMENT_SUPABASE_PROJECT_REF;
    if (host === production || (!local && (!ref || host !== `${ref}.supabase.co`))) throw new Error("An isolated Development database is required.");
  }
}

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error("Supabase environment variables are not configured.");
  assertDatabaseTargetAllowed(url);
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}
