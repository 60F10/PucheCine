import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { buscarPeliculas, TmdbError } from "@/lib/tmdb/client";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const pagina = Number.parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10);

  if (q.length < 2 || q.length > 100) {
    return NextResponse.json({ error: "La búsqueda debe tener entre 2 y 100 caracteres" }, { status: 400 });
  }
  if (!Number.isInteger(pagina) || pagina < 1 || pagina > 500) {
    return NextResponse.json({ error: "Página no válida" }, { status: 400 });
  }

  try {
    return NextResponse.json(await buscarPeliculas(q, pagina));
  } catch (err) {
    const status = err instanceof TmdbError ? err.status : 500;
    if (err instanceof TmdbError && err.status === 503) {
      console.error("[tmdb] configuración", err.message);
      return NextResponse.json({ error: `TMDB mal configurado: ${err.message}` }, { status: 503 });
    }
    console.error("[tmdb/search]", err);
    return NextResponse.json({ error: "No se pudo consultar TMDB" }, { status });
  }
}
