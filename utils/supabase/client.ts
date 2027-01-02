import { createBrowserClient } from "@supabase/ssr";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";

let embeddedClient: SupabaseClient | undefined;

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Supabase URL and publishable key must be configured.");
  }

  if (typeof window !== "undefined" && window.self !== window.top) {
    if (embeddedClient) return embeddedClient;
    embeddedClient = createSupabaseClient(supabaseUrl, supabaseKey, {
      auth: {
        storage: window.localStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: "pkce",
      },
    });
    return embeddedClient;
  }

  return createBrowserClient(supabaseUrl, supabaseKey, {
    auth: {
      experimental: { appendPkceFlowIdToRedirects: true },
    },
  });
}
