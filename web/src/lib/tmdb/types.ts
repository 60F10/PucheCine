/** Película (TMDB movie) o serie (TMDB tv). Coincide con puchecine.sesiones.tipo_contenido. */
export type TipoContenido = "pelicula" | "serie";

export const TIPOS_CONTENIDO: readonly TipoContenido[] = ["pelicula", "serie"];

export function esTipoContenido(valor: unknown): valor is TipoContenido {
  return valor === "pelicula" || valor === "serie";
}

/** Resultado resumido de una búsqueda en TMDB, listo para pintar en la lista. */
export interface PeliculaResumen {
  tipo: TipoContenido;
  tmdbId: number;
  titulo: string;
  tituloOriginal: string;
  anio: number | null;
  posterPath: string | null;
  sinopsis: string;
}

/** Datos del título que se guardan en la sesión y se inyectan en las plantillas. */
export interface PeliculaDetalle {
  tipo: TipoContenido;
  tmdbId: number;
  titulo: string;
  anio: number | null;
  posterPath: string | null;
  /** Director en películas; creadores en series. */
  director: string | null;
  imdbId: string | null;
  duracionMin: number | null;
  temporadas: number | null;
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

export const ETIQUETA_TIPO: Record<TipoContenido, string> = { pelicula: "Película", serie: "Serie" };

/** Etiqueta para el campo director según el tipo. */
export const ETIQUETA_AUTORIA: Record<TipoContenido, string> = {
  pelicula: "Dirección",
  serie: "Creación",
};
