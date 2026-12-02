"use server";

import { refresh } from "next/cache";
import { EmailConfigError, enviarCorreo } from "@/lib/email/gmail";
import type { CanalEnvio } from "@/lib/sesiones";
import { siteUrl, entradaUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import { normalizarTelefono } from "@/lib/telefono";
import { obtenerEntrada } from "@/lib/tickets/entrada";
import { renderEmailEntrada } from "@/lib/tickets/email";
import { pdfEntrada } from "@/lib/tickets/imagen";

export type NuevoInvitado = {
  nombre: string;
  email: string | null;
  telefono: string | null;
  canal: CanalEnvio;
};

export type ResultadoAccion = { ok: boolean; mensaje: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MAX_INVITADOS = 50;
const PAUSA_ENTRE_CORREOS_MS = 1200;

function esCanal(v: unknown): v is CanalEnvio {
  return v === "email" || v === "whatsapp";
}

function limpiarInvitado(raw: NuevoInvitado): NuevoInvitado | null {
  const nombre = typeof raw.nombre === "string" ? raw.nombre.trim().slice(0, 120) : "";
  const email = typeof raw.email === "string" && EMAIL_RE.test(raw.email.trim())
    ? raw.email.trim().toLowerCase()
    : null;
  const telefono = typeof raw.telefono === "string" ? normalizarTelefono(raw.telefono) : null;
  if (!nombre || !esCanal(raw.canal)) return null;
  if (raw.canal === "email" && !email) return null;
  if (raw.canal === "whatsapp" && !telefono) return null;
  return { nombre, email, telefono, canal: raw.canal };
}

function mensajeErrorAlta(code: string | undefined, nombre: string): string {
  switch (code) {
    case "23505":
      return `${nombre} ya está invitado`;
    case "23514":
      return `No quedan butacas libres para ${nombre}`;
    default:
      return `No se pudo invitar a ${nombre}`;
  }
}

/** Añade invitados a la sesión. La BD asigna butaca, ID de entrada y token. */
export async function anadirInvitados(
  sesionId: string,
  invitados: NuevoInvitado[],
): Promise<ResultadoAccion> {
  if (!UUID_RE.test(sesionId) || !Array.isArray(invitados)) {
    return { ok: false, mensaje: "Petición no válida" };
  }
  const limpios = invitados.slice(0, MAX_INVITADOS).map(limpiarInvitado);
  if (limpios.some((i) => i === null)) {
    return { ok: false, mensaje: "Cada invitado necesita nombre y un email o teléfono válido" };
  }

  const supabase = await createClient();
  const errores: string[] = [];
  let anadidos = 0;

  // Una a una: así un duplicado o la sala llena no tumban al resto.
  for (const inv of limpios as NuevoInvitado[]) {
    const { error } = await supabase.from("invitaciones").insert({
      sesion_id: sesionId,
      nombre: inv.nombre,
      email: inv.email,
      telefono: inv.telefono,
      canal: inv.canal,
    });
    if (error) {
      console.error("[anadirInvitados]", error.code, error.message);
      errores.push(mensajeErrorAlta(error.code, inv.nombre));
    } else {
      anadidos++;
    }
  }

  refresh();
  if (errores.length === 0) {
    return { ok: true, mensaje: anadidos === 1 ? "Invitado añadido" : `${anadidos} invitados añadidos` };
  }
  return { ok: anadidos > 0, mensaje: errores.join(". ") };
}

export async function quitarInvitado(invitacionId: string): Promise<ResultadoAccion> {
  if (!UUID_RE.test(invitacionId)) return { ok: false, mensaje: "Petición no válida" };
  const supabase = await createClient();
  const { error } = await supabase.from("invitaciones").delete().eq("id", invitacionId);
  if (error) return { ok: false, mensaje: "No se pudo quitar al invitado" };
  refresh();
  return { ok: true, mensaje: "Invitado quitado" };
}

export async function cambiarCanal(invitacionId: string, canal: CanalEnvio): Promise<ResultadoAccion> {
  if (!UUID_RE.test(invitacionId) || !esCanal(canal)) {
    return { ok: false, mensaje: "Petición no válida" };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("invitaciones").update({ canal }).eq("id", invitacionId);
  if (error) {
    return {
      ok: false,
      mensaje: canal === "email" ? "Este invitado no tiene email" : "Este invitado no tiene teléfono",
    };
  }
  refresh();
  return { ok: true, mensaje: "Canal actualizado" };
}

/** Registra que la entrada se compartió por WhatsApp (el envío lo hace el móvil del usuario). */
export async function marcarCompartidaWhatsApp(invitacionId: string): Promise<ResultadoAccion> {
  if (!UUID_RE.test(invitacionId)) return { ok: false, mensaje: "Petición no válida" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("finalizar_envio", { p_invitacion: invitacionId, p_ok: true });
  if (error) {
    console.error("[marcarCompartidaWhatsApp]", error.message);
    return { ok: false, mensaje: "No se pudo guardar el envío en el historial" };
  }
  refresh();
  return { ok: true, mensaje: "Entrada compartida" };
}

type InvitacionReservada = { id: string; token_publico: string; email: string | null };

const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Envía por Gmail las entradas de email pendientes o fallidas de la sesión.
 * Con invitacionId, solo esa. Cada invitación se reserva en la BD antes de
 * enviarla, así dos pulsaciones seguidas no mandan el correo dos veces.
 */
export async function enviarEntradasEmail(
  sesionId: string,
  invitacionId?: string,
): Promise<ResultadoAccion> {
  if (!UUID_RE.test(sesionId) || (invitacionId !== undefined && !UUID_RE.test(invitacionId))) {
    return { ok: false, mensaje: "Petición no válida" };
  }

  const supabase = await createClient();
  let query = supabase
    .from("invitaciones")
    .select("id")
    .eq("sesion_id", sesionId)
    .eq("canal", "email")
    .in("estado_envio", ["pendiente", "fallida", "enviando"]);
  if (invitacionId) query = query.eq("id", invitacionId);
  const { data: candidatas, error } = await query.returns<{ id: string }[]>();
  if (error) return { ok: false, mensaje: "No se pudieron cargar las invitaciones" };
  if (!candidatas?.length) return { ok: true, mensaje: "No hay entradas pendientes de enviar por email" };

  const base = await siteUrl();
  let enviadas = 0;
  const fallos: string[] = [];

  for (const [i, { id }] of candidatas.entries()) {
    const { data: reservadas } = await supabase.rpc("reservar_envio", { p_invitacion: id });
    const inv = (reservadas as InvitacionReservada[] | null)?.[0];
    if (!inv?.email) continue; // Otro envío la tiene en curso

    if (i > 0) await pausa(PAUSA_ENTRE_CORREOS_MS);

    try {
      const entrada = await obtenerEntrada(inv.token_publico);
      if (!entrada) throw new Error("Entrada no encontrada");
      const url = entradaUrl(base, inv.token_publico);
      const correo = renderEmailEntrada(entrada, {
        entrada: url,
        barras: `${url}/codigo/barras`,
        qr: entrada.imdb_id ? `${url}/codigo/qr` : null,
      });
      const pdf = await pdfEntrada(entrada);
      const mensajeId = await enviarCorreo({
        para: inv.email,
        nombreRemitente: entrada.nombre_cine,
        asunto: correo.asunto,
        html: correo.html,
        texto: correo.texto,
        adjuntos: [{ nombre: `Entrada_${entrada.ticket_id}.pdf`, contenido: pdf, tipo: "application/pdf" }],
      });
      await supabase.rpc("finalizar_envio", { p_invitacion: id, p_ok: true, p_mensaje_id: mensajeId });
      enviadas++;
    } catch (err) {
      const detalle = err instanceof Error ? err.message : String(err);
      console.error("[enviarEntradasEmail]", id, detalle);
      await supabase.rpc("finalizar_envio", { p_invitacion: id, p_ok: false, p_error: detalle });
      fallos.push(inv.email);
      if (err instanceof EmailConfigError) {
        refresh();
        return { ok: false, mensaje: "Falta configurar Gmail en el servidor (GMAIL_USER y GMAIL_APP_PASSWORD)" };
      }
    }
  }

  refresh();
  if (fallos.length === 0) {
    return { ok: true, mensaje: enviadas === 1 ? "Entrada enviada" : `${enviadas} entradas enviadas` };
  }
  return {
    ok: enviadas > 0,
    mensaje: `${enviadas} enviadas, ${fallos.length} con error. Puedes reintentarlo.`,
  };
}
