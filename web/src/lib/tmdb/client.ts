import "server-only";

import type { BusquedaResultado, PeliculaDetalle, PeliculaResumen, TipoContenido } from "./types";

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
interface RawMultiItem {
  id: number;
  media_type: "movie" | "tv" | "person" | "collection";
  title?: string;
  original_title?: string;
  release_date?: string;
  name?: string;
  original_name?: string;
  first_air_date?: string;
  poster_path?: string | null;
  overview?: string;
}

interface RawSearch {
  page: number;
  total_pages: number;
  results: RawMultiItem[];
}

interface RawMovieDetails {
  id: number;
  title: string;
  release_date?: string;
  poster_path: string | null;
  imdb_id: string | null;
  runtime: number | null;
  credits?: { crew: { job: string; name: string }[] };
}

interface RawTvDetails {
  id: number;
  name: string;
  first_air_date?: string;
  poster_path: string | null;
  episode_run_time?: number[];
  number_of_seasons?: number;
  created_by?: { name: string }[];
  external_ids?: { imdb_id: string | null };
  aggregate_credits?: { crew: { name: string; jobs: { job: string }[] }[] };
}

/**
 * Admite el token de lectura v4 (TMDB_READ_TOKEN, recomendado) o la API key v3
 * (TMDB_API_KEY, la que usaba sesion.json). Ninguno llega nunca al navegador.
 */
type Credencial = { tipo: "token" | "apiKey"; headers: HeadersInit; params: Record<string, string> };

/** Tolera lo típico al pegar en Vercel: espacios, saltos de línea, comillas o el prefijo "Bearer ". */
function limpiar(valor: string | undefined): string | null {
  const v = valor
    ?.trim()
    .replace(/^["']|["']$/g, "")
    .replace(/^Bearer\s+/i, "")
    .trim();
  return v ? v : null;
}

function credenciales(): Credencial[] {
  const lista: Credencial[] = [];
  const token = limpiar(process.env.TMDB_READ_TOKEN);
  if (token) lista.push({ tipo: "token", headers: { Authorization: `Bearer ${token}` }, params: {} });

  const apiKey = limpiar(process.env.TMDB_API_KEY);
  if (apiKey) lista.push({ tipo: "apiKey", headers: {}, params: { api_key: apiKey } });

  if (lista.length === 0) {
    throw new TmdbError("Falta TMDB_READ_TOKEN o TMDB_API_KEY en las variables de entorno", 503);
  }
  return lista;
}

async function tmdbFetch<T>(
  path: string,
  params: Record<string, string>,
  revalidate: number,
): Promise<T> {
  // Si el token v4 es rechazado (401) y hay API key v3, se reintenta con ella.
  let ultimoStatus = 0;
  for (const auth of credenciales()) {
    const url = new URL(`${TMDB_BASE}${path}`);
    for (const [k, v] of Object.entries({ ...params, ...auth.params, language: IDIOMA })) {
      url.searchParams.set(k, v);
    }

    const res = await fetch(url, {
      headers: { Accept: "application/json", ...auth.headers },
      next: { revalidate },
    });

    if (res.ok) return (await res.json()) as T;

    ultimoStatus = res.status;
    console.error(`[tmdb] ${auth.tipo} → ${res.status} en ${path}: ${(await res.text()).slice(0, 200)}`);
    if (res.status !== 401) break;
  }

  if (ultimoStatus === 401) throw new TmdbError("Credencial de TMDB no válida", 503);
  throw new TmdbError(`TMDB respondió ${ultimoStatus} en ${path}`, ultimoStatus === 404 ? 404 : 502);
}

function anioDe(releaseDate?: string): number | null {
  const anio = releaseDate ? Number.parseInt(releaseDate.slice(0, 4), 10) : NaN;
  return Number.isFinite(anio) ? anio : null;
}

/** Busca películas y series a la vez (search/multi); descarta personas y colecciones. */
export async function buscarPeliculas(query: string, pagina = 1): Promise<BusquedaResultado> {
  const data = await tmdbFetch<RawSearch>(
    "/search/multi",
    { query, page: String(pagina), include_adult: "false" },
    60 * 60,
  );

  const resultados: PeliculaResumen[] = data.results.flatMap((m): PeliculaResumen[] => {
    if (m.media_type === "movie") {
      return [
        {
          tipo: "pelicula",
          tmdbId: m.id,
          titulo: m.title ?? "",
          tituloOriginal: m.original_title ?? m.title ?? "",
          anio: anioDe(m.release_date),
          posterPath: m.poster_path ?? null,
          sinopsis: m.overview ?? "",
        },
      ];
    }
    if (m.media_type === "tv") {
      return [
        {
          tipo: "serie",
          tmdbId: m.id,
          titulo: m.name ?? "",
          tituloOriginal: m.original_name ?? m.name ?? "",
          anio: anioDe(m.first_air_date),
          posterPath: m.poster_path ?? null,
          sinopsis: m.overview ?? "",
        },
      ];
    }
    return [];
  });

  return { resultados, pagina: data.page, totalPaginas: data.total_pages };
}

/** Equivale al paso 2b de Program.cs: detalles + créditos para director e IMDb ID. */
export async function obtenerPelicula(tmdbId: number): Promise<PeliculaDetalle> {
  const m = await tmdbFetch<RawMovieDetails>(
    `/movie/${tmdbId}`,
    { append_to_response: "credits" },
    60 * 60 * 24,
  );

  return {
    tipo: "pelicula",
    tmdbId: m.id,
    titulo: m.title,
    anio: anioDe(m.release_date),
    posterPath: m.poster_path,
    director: m.credits?.crew.find((c) => c.job === "Director")?.name ?? null,
    imdbId: m.imdb_id || null,
    duracionMin: m.runtime || null,
    temporadas: null,
  };
}

/** Ficha de una serie: creadores (o, si no hay, quien la dirige) e IMDb ID vía external_ids. */
export async function obtenerSerie(tmdbId: number): Promise<PeliculaDetalle> {
  const t = await tmdbFetch<RawTvDetails>(
    `/tv/${tmdbId}`,
    { append_to_response: "external_ids,aggregate_credits" },
    60 * 60 * 24,
  );

  const creadores = (t.created_by ?? []).map((c) => c.name).filter(Boolean);
  const directores = (t.aggregate_credits?.crew ?? [])
    .filter((c) => c.jobs.some((j) => j.job === "Director"))
    .map((c) => c.name);
  const autoria = (creadores.length > 0 ? creadores : directores).slice(0, 3).join(", ");

  return {
    tipo: "serie",
    tmdbId: t.id,
    titulo: t.name,
    anio: anioDe(t.first_air_date),
    posterPath: t.poster_path,
    director: autoria || null,
    imdbId: t.external_ids?.imdb_id || null,
    duracionMin: t.episode_run_time?.[0] || null,
    temporadas: t.number_of_seasons || null,
  };
}

export function obtenerTitulo(tipo: TipoContenido, tmdbId: number): Promise<PeliculaDetalle> {
  return tipo === "serie" ? obtenerSerie(tmdbId) : obtenerPelicula(tmdbId);
}
