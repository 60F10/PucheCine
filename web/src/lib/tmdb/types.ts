/** Resultado resumido de una búsqueda en TMDB, listo para pintar en la lista. */
export interface PeliculaResumen {
  tmdbId: number;
  titulo: string;
  tituloOriginal: string;
  anio: number | null;
  posterPath: string | null;
  sinopsis: string;
}

/** Datos de la película que se guardan en la sesión y se inyectan en las plantillas. */
export interface PeliculaDetalle {
  tmdbId: number;
  titulo: string;
  anio: number | null;
  posterPath: string | null;
  director: string | null;
  imdbId: string | null;
  duracionMin: number | null;
}

export interface BusquedaResultado {
  resultados: PeliculaResumen[];
  pagina: number;
  totalPaginas: number;
}

export type PosterSize = "w92" | "w185" | "w342" | "w500";

/** Misma URL que usaba Program.cs (w500) para las entradas; tamaños menores para listas. */
export function posterUrl(posterPath: string | null, size: PosterSize = "w500"): string | null {
  return posterPath ? `https://image.tmdb.org/t/p/${size}${posterPath}` : null;
}
