import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { obtenerPelicula, TmdbError } from "@/lib/tmdb/client";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const { id } = await params;
  const tmdbId = Number.parseInt(id, 10);
  if (!Number.isInteger(tmdbId) || tmdbId <= 0 || String(tmdbId) !== id) {
    return NextResponse.json({ error: "ID de película no válido" }, { status: 400 });
  }

  try {
    return NextResponse.json(await obtenerPelicula(tmdbId));
  } catch (err) {
    const status = err instanceof TmdbError ? err.status : 500;
    if (err instanceof TmdbError && err.status === 503) {
      console.error("[tmdb] configuración", err.message);
      return NextResponse.json({ error: `TMDB mal configurado: ${err.message}` }, { status: 503 });
    }
    console.error("[tmdb/movie]", err);
    return NextResponse.json(
      { error: status === 404 ? "Película no encontrada" : "No se pudo consultar TMDB" },
      { status },
    );
  }
}
