import "server-only";

import type { BusquedaResultado, PeliculaDetalle, PeliculaResumen } from "./types";

const TMDB_BASE = "https://api.themoviedb.org/3";
const IDIOMA = "es-ES";

export class TmdbError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "TmdbError";
  }
}

// ── Respuestas crudas de TMDB (solo los campos que usamos) ──────────
interface RawMovie {
  id: number;
  title: string;
  original_title: string;
  release_date?: string;
  poster_path: string | null;
  overview?: string;
}

interface RawSearch {
  page: number;
  total_pages: number;
  results: RawMovie[];
}

interface RawDetails extends RawMovie {
  imdb_id: string | null;
  runtime: number | null;
  credits?: { crew: { job: string; name: string }[] };
}

/**
 * Admite el token de lectura v4 (TMDB_READ_TOKEN, recomendado) o la API key v3
 * (TMDB_API_KEY, la que usaba sesion.json). Ninguno llega nunca al navegador.
 */
function credenciales(): { headers: HeadersInit; params: Record<string, string> } {
  const token = process.env.TMDB_READ_TOKEN;
  if (token) return { headers: { Authorization: `Bearer ${token}` }, params: {} };

  const apiKey = process.env.TMDB_API_KEY;
  if (apiKey) return { headers: {}, params: { api_key: apiKey } };

  throw new TmdbError("Falta TMDB_READ_TOKEN o TMDB_API_KEY en las variables de entorno", 500);
}

async function tmdbFetch<T>(
  path: string,
  params: Record<string, string>,
  revalidate: number,
): Promise<T> {
  const auth = credenciales();
  const url = new URL(`${TMDB_BASE}${path}`);
  for (const [k, v] of Object.entries({ ...params, ...auth.params, language: IDIOMA })) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url, {
    headers: { Accept: "application/json", ...auth.headers },
    next: { revalidate },
  });

  if (!res.ok) {
    throw new TmdbError(`TMDB respondió ${res.status} en ${path}`, res.status === 404 ? 404 : 502);
  }
  return (await res.json()) as T;
}

function anioDe(releaseDate?: string): number | null {
  const anio = releaseDate ? Number.parseInt(releaseDate.slice(0, 4), 10) : NaN;
  return Number.isFinite(anio) ? anio : null;
}

export async function buscarPeliculas(query: string, pagina = 1): Promise<BusquedaResultado> {
  const data = await tmdbFetch<RawSearch>(
    "/search/movie",
    { query, page: String(pagina), include_adult: "false" },
    60 * 60,
  );

  const resultados: PeliculaResumen[] = data.results.map((m) => ({
    tmdbId: m.id,
    titulo: m.title,
    tituloOriginal: m.original_title,
    anio: anioDe(m.release_date),
    posterPath: m.poster_path,
    sinopsis: m.overview ?? "",
  }));

  return { resultados, pagina: data.page, totalPaginas: data.total_pages };
}

/** Equivale al paso 2b de Program.cs: detalles + créditos para director e IMDb ID. */
export async function obtenerPelicula(tmdbId: number): Promise<PeliculaDetalle> {
  const m = await tmdbFetch<RawDetails>(
    `/movie/${tmdbId}`,
    { append_to_response: "credits" },
    60 * 60 * 24,
  );

  return {
    tmdbId: m.id,
    titulo: m.title,
    anio: anioDe(m.release_date),
    posterPath: m.poster_path,
    director: m.credits?.crew.find((c) => c.job === "Director")?.name ?? null,
    imdbId: m.imdb_id || null,
    duracionMin: m.runtime || null,
  };
}
