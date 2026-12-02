import { NextResponse, type NextRequest } from "next/server";
import { GOOGLE_TOKEN_COOKIE, GOOGLE_TOKEN_MAX_AGE } from "@/lib/google";
import { safeNextPath } from "@/lib/safe-redirect";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=missing_code", origin));
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(new URL("/login?error=exchange_failed", origin));
  }

  // Proyecto Supabase compartido: sin trigger en auth.users, el perfil se crea aquí.
  const { error: profileError } = await supabase
    .from("perfiles")
    .upsert({}, { onConflict: "id", ignoreDuplicates: true });
  if (profileError) {
    console.error("No se pudo crear el perfil de PucheCine", profileError.message);
  }

  const response = NextResponse.redirect(new URL(next, origin));

  // Supabase no persiste el token de Google: lo guardamos para la People API.
  const providerToken = data.session?.provider_token;
  if (providerToken) {
    response.cookies.set(GOOGLE_TOKEN_COOKIE, providerToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: GOOGLE_TOKEN_MAX_AGE,
    });
  }

  return response;
}
