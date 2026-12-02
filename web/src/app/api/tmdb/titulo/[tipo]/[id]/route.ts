import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { obtenerTitulo, TmdbError } from "@/lib/tmdb/client";
import { esTipoContenido } from "@/lib/tmdb/types";

/** GET /api/tmdb/titulo/pelicula/603 · GET /api/tmdb/titulo/serie/1399 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ tipo: string; id: string }> },
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const { tipo, id } = await params;
  const tmdbId = Number.parseInt(id, 10);
  if (!esTipoContenido(tipo)) {
    return NextResponse.json({ error: "Tipo no válido (pelicula o serie)" }, { status: 400 });
  }
  if (!Number.isInteger(tmdbId) || tmdbId <= 0 || String(tmdbId) !== id) {
    return NextResponse.json({ error: "ID de TMDB no válido" }, { status: 400 });
  }

  try {
    return NextResponse.json(await obtenerTitulo(tipo, tmdbId));
  } catch (err) {
    const status = err instanceof TmdbError ? err.status : 500;
    if (err instanceof TmdbError && err.status === 503) {
      console.error("[tmdb] configuración", err.message);
      return NextResponse.json({ error: `TMDB mal configurado: ${err.message}` }, { status: 503 });
    }
    console.error("[tmdb/titulo]", err);
    return NextResponse.json(
      { error: status === 404 ? "Título no encontrado" : "No se pudo consultar TMDB" },
      { status },
    );
  }
}
