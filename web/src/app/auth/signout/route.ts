import { NextResponse, type NextRequest } from "next/server";
import { GOOGLE_TOKEN_COOKIE } from "@/lib/google";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();

  const response = NextResponse.redirect(new URL("/login", request.nextUrl.origin), {
    status: 303,
  });
  response.cookies.delete(GOOGLE_TOKEN_COOKIE);
  return response;
}
