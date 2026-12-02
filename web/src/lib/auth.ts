import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
};

function readString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Usuario autenticado o redirección a /login. */
export async function getCurrentUser(): Promise<CurrentUser> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    redirect("/login");
  }

  const { user } = data;
  const meta = user.user_metadata as Record<string, unknown>;
  const email = user.email ?? "";

  return {
    id: user.id,
    email,
    name: readString(meta.full_name) ?? readString(meta.name) ?? email,
    avatarUrl: readString(meta.avatar_url) ?? readString(meta.picture),
  };
}
