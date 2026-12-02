import { createBrowserClient } from "@supabase/ssr";
import { DB_SCHEMA, supabasePublishableKey, supabaseUrl } from "./env";

export function createClient() {
  return createBrowserClient(supabaseUrl(), supabasePublishableKey(), {
    db: { schema: DB_SCHEMA },
  });
}
