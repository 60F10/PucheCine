import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { TipoContenido } from "@/lib/tmdb/types";

/** Datos que pinta una entrada (RPC puchecine.entrada_por_token). */
export type Entrada = {
  nombre: string;
  butaca: string;
  ticket_id: string;
  titulo: string;
  anio: number | null;
  director: string | null;
  imdb_id: string | null;
  poster_path: string | null;
  fecha: string;
  hora: string;
  lugar: string;
  nombre_cine: string;
  sesion_estado: "borrador" | "enviada" | "cancelada";
  tipo_contenido: TipoContenido;
};

export const TOKEN_RE = /^[0-9a-f]{32}$/;

/** Entrada por su token público, o null si el token no existe. */
export async function obtenerEntrada(token: string): Promise<Entrada | null> {
  if (!TOKEN_RE.test(token)) return null;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("entrada_por_token", { p_token: token });

  if (error) throw new Error(`No se pudo cargar la entrada: ${error.message}`);
  return (data as Entrada[] | null)?.[0] ?? null;
}

/** Marca la primera apertura de la entrada (la BD ignora al dueño). */
export async function registrarApertura(token: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("registrar_apertura", { p_token: token });
  if (error) console.error("[registrarApertura]", error.message);
}

/** Destino del QR: la ficha de IMDb, como en la plantilla original. */
export function imdbUrl(imdbId: string | null): string | null {
  return imdbId && /^tt\d+$/.test(imdbId) ? `https://www.imdb.com/title/${imdbId}/` : null;
}
