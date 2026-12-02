import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { GOOGLE_TOKEN_COOKIE } from "@/lib/google";
import { GoogleAuthError, listarContactosGoogle } from "@/lib/google-contacts";
import { createClient } from "@/lib/supabase/server";

/** Contactos de Google del usuario (People API) con email o teléfono. */
export async function GET() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    return NextResponse.json({ error: "no_session" }, { status: 401 });
  }

  const token = (await cookies()).get(GOOGLE_TOKEN_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ error: "google_reauth" }, { status: 401 });
  }

  try {
    const contactos = await listarContactosGoogle(token);
    return NextResponse.json(
      { contactos },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    if (err instanceof GoogleAuthError) {
      return NextResponse.json({ error: "google_reauth" }, { status: 401 });
    }
    console.error("[contactos/google]", err);
    return NextResponse.json({ error: "google_error" }, { status: 502 });
  }
}
