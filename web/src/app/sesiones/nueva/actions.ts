"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { obtenerPelicula, TmdbError } from "@/lib/tmdb/client";

export interface CrearSesionState {
  error?: string;
  campos?: Partial<Record<"tmdbId" | "fecha" | "hora" | "lugar", string>>;
}

const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;
const HORA_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function texto(form: FormData, campo: string): string {
  const v = form.get(campo);
  return typeof v === "string" ? v.trim() : "";
}

export async function crearSesion(
  _prev: CrearSesionState,
  form: FormData,
): Promise<CrearSesionState> {
  const tmdbId = Number.parseInt(texto(form, "tmdbId"), 10);
  const fecha = texto(form, "fecha");
  const hora = texto(form, "hora");
  const lugar = texto(form, "lugar");

  const campos: CrearSesionState["campos"] = {};
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) campos.tmdbId = "Elige una película";
  if (!FECHA_RE.test(fecha) || Number.isNaN(Date.parse(fecha))) campos.fecha = "Fecha no válida";
  if (!HORA_RE.test(hora)) campos.hora = "Hora no válida";
  if (lugar.length < 1 || lugar.length > 120) campos.lugar = "Indica el lugar (máx. 120 caracteres)";
  if (Object.keys(campos).length > 0) return { campos };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión ha caducado. Vuelve a iniciar sesión." };

  // Los datos de la película se vuelven a pedir en el servidor: el cliente solo envía el ID.
  let pelicula;
  try {
    pelicula = await obtenerPelicula(tmdbId);
  } catch (err) {
    console.error("[crearSesion] TMDB", err);
    return {
      error: err instanceof TmdbError && err.status === 404
        ? "TMDB no encuentra esa película"
        : "No se pudo consultar TMDB. Inténtalo de nuevo.",
    };
  }

  // user_id lo rellena la BD (default auth.uid()) y lo exige RLS.
  const { data, error } = await supabase
    .from("sesiones")
    .insert({
      tmdb_id: pelicula.tmdbId,
      titulo: pelicula.titulo,
      anio: pelicula.anio,
      director: pelicula.director,
      imdb_id: pelicula.imdbId,
      poster_path: pelicula.posterPath,
      fecha,
      hora,
      lugar,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("[crearSesion] insert", error);
    return { error: "No se pudo guardar la sesión." };
  }

  redirect(`/sesiones/${data.id}`);
}
