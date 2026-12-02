import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { TipoContenido } from "@/lib/tmdb/types";

export type SesionEstado = "borrador" | "enviada" | "cancelada";
export type EnvioEstado = "pendiente" | "enviando" | "enviada" | "fallida";
export type CanalEnvio = "email" | "whatsapp";

export type SesionResumen = {
  id: string;
  titulo: string;
  anio: number | null;
  poster_path: string | null;
  fecha: string;
  hora: string;
  lugar: string;
  estado: SesionEstado;
};

export type Invitacion = {
  id: string;
  nombre: string;
  email: string | null;
  telefono: string | null;
  canal: CanalEnvio;
  butaca: string;
  ticket_id: string;
  token_publico: string;
  estado_envio: EnvioEstado;
  enviada_at: string | null;
  abierta_at: string | null;
  ultimo_error: string | null;
};

export const INVITACION_CAMPOS =
  "id, nombre, email, telefono, canal, butaca, ticket_id, token_publico, estado_envio, enviada_at, abierta_at, ultimo_error";

export type SesionDetalle = SesionResumen & {
  tipo_contenido: TipoContenido;
  director: string | null;
  imdb_id: string | null;
  invitaciones: Invitacion[];
};

const RESUMEN = "id, titulo, anio, poster_path, fecha, hora, lugar, estado";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Sesiones del usuario (RLS filtra por auth.uid()), de la más reciente a la más antigua. */
export async function listarSesiones(): Promise<SesionResumen[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sesiones")
    .select(RESUMEN)
    .order("fecha", { ascending: false })
    .order("hora", { ascending: false })
    .returns<SesionResumen[]>();

  if (error) throw new Error(`No se pudieron cargar las sesiones: ${error.message}`);
  return data ?? [];
}

/** Sesión con sus invitaciones, o null si no existe o no es del usuario. */
export async function obtenerSesion(id: string): Promise<SesionDetalle | null> {
  if (!UUID_RE.test(id)) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sesiones")
    .select(
      `${RESUMEN}, tipo_contenido, director, imdb_id, invitaciones (${INVITACION_CAMPOS})`,
    )
    .eq("id", id)
    .order("nombre", { referencedTable: "invitaciones" })
    .maybeSingle<SesionDetalle>();

  if (error) throw new Error(`No se pudo cargar la sesión: ${error.message}`);
  return data;
}

const fechaFmt = new Intl.DateTimeFormat("es-ES", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "sábado, 6 de diciembre de 2026" a partir de "2026-12-06". */
export function formatearFecha(fecha: string): string {
  return fechaFmt.format(new Date(`${fecha}T00:00:00Z`));
}

/** "21:30" a partir de "21:30:00". */
export function formatearHora(hora: string): string {
  return hora.slice(0, 5);
}

export const ESTADO_SESION: Record<SesionEstado, string> = {
  borrador: "Borrador",
  enviada: "Enviada",
  cancelada: "Cancelada",
};

export const ESTADO_ENVIO: Record<EnvioEstado, string> = {
  pendiente: "Pendiente",
  enviando: "Enviando",
  enviada: "Enviada",
  fallida: "Error",
};
