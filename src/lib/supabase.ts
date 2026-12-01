import { createClient } from "@supabase/supabase-js";

// The publishable key is meant for the browser. Access is enforced by the
// row level security rules in supabase/schema.sql.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://gliuwekxjkkzpgwsvdpc.supabase.co";
const key = process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_CVFafTcOlA0U3qaiKG5vQQ_M4IB6iiy";

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "erc-auth" },
});

export const BUCKET = "uploads";
