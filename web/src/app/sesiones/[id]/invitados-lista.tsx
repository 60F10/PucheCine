"use client";

import { useState, useTransition } from "react";
import { EstadoBadge, type Tono } from "@/components/estado-badge";
import type { CanalEnvio, EnvioEstado } from "@/lib/sesiones";
import {
  cambiarCanal,
  enviarEntradasEmail,
  marcarCompartidaWhatsApp,
  quitarInvitado,
  type ResultadoAccion,
} from "./actions";

export type InvitacionVista = {
  id: string;
  nombre: string;
  email: string | null;
  telefono: string | null;
  canal: CanalEnvio;
  butaca: string;
  ticketId: string;
  estado: EnvioEstado;
  abierta: boolean;
  ultimoError: string | null;
  urlEntrada: string;
  whatsappHref: string | null;
};

const TONO: Record<EnvioEstado, Tono> = {
  pendiente: "aviso",
  enviando: "neutro",
  enviada: "ok",
  fallida: "error",
};

function etiquetaEstado(inv: InvitacionVista): string {
  if (inv.abierta) return "Abierta";
  switch (inv.estado) {
    case "pendiente":
      return "Pendiente";
    case "enviando":
      return "Enviando";
    case "enviada":
      return inv.canal === "whatsapp" ? "Compartida" : "Enviada";
    case "fallida":
      return "Error";
  }
}

const boton =
  "inline-flex h-9 items-center justify-center rounded-lg px-3 text-sm font-semibold transition active:scale-95 disabled:opacity-50";

export function InvitadosLista({
  sesionId,
  invitaciones,
}: {
  sesionId: string;
  invitaciones: InvitacionVista[];
}) {
  const [pending, startTransition] = useTransition();
  const [aviso, setAviso] = useState<ResultadoAccion | null>(null);
  const [confirmarQuitar, setConfirmarQuitar] = useState<string | null>(null);

  const pendientesEmail = invitaciones.filter(
    (i) => i.canal === "email" && (i.estado === "pendiente" || i.estado === "fallida"),
  ).length;

  function ejecutar(accion: () => Promise<ResultadoAccion>) {
    setAviso(null);
    startTransition(async () => {
      const r = await accion();
      setAviso(r);
    });
  }

  if (invitaciones.length === 0) {
    return <p className="mt-2 text-sm text-muted">Aún no hay invitados. Añádelos desde tus contactos o a mano.</p>;
  }

  return (
    <div className="mt-3 flex flex-col gap-3">
      {pendientesEmail > 0 ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => ejecutar(() => enviarEntradasEmail(sesionId))}
          className={`${boton} h-11 bg-puche-gradient text-white shadow-lg`}
        >
          {pending ? "Enviando…" : `✉️ Enviar ${pendientesEmail} ${pendientesEmail === 1 ? "entrada" : "entradas"} por email`}
        </button>
      ) : null}

      {aviso ? (
        <p
          role="status"
          className={`rounded-lg px-3 py-2 text-sm ${aviso.ok ? "bg-emerald-400/15 text-emerald-200" : "bg-puche-red/25 text-red-200"}`}
        >
          {aviso.mensaje}
        </p>
      ) : null}

      <ul className="divide-y divide-line">
        {invitaciones.map((inv) => {
          const otroCanal: CanalEnvio = inv.canal === "email" ? "whatsapp" : "email";
          const puedeCambiar = otroCanal === "email" ? Boolean(inv.email) : Boolean(inv.telefono);
          const destino = inv.canal === "email" ? inv.email : inv.telefono;
          const emailPendiente = inv.canal === "email" && (inv.estado === "pendiente" || inv.estado === "fallida");

          return (
            <li key={inv.id} className="flex flex-col gap-2 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{inv.nombre}</p>
                  <p className="truncate text-xs text-muted">
                    {inv.canal === "email" ? "✉️" : "💬"} {destino}
                  </p>
                  <p className="truncate text-xs text-muted">
                    Butaca {inv.butaca} · <span className="font-mono">{inv.ticketId}</span>
                  </p>
                </div>
                <EstadoBadge texto={etiquetaEstado(inv)} tono={inv.abierta ? "ok" : TONO[inv.estado]} />
              </div>

              {inv.estado === "fallida" && inv.ultimoError ? (
                <p className="text-xs text-red-300">{inv.ultimoError}</p>
              ) : null}

              <div className="flex flex-wrap gap-2">
                {inv.canal === "whatsapp" && inv.whatsappHref ? (
                  <a
                    href={inv.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => ejecutar(() => marcarCompartidaWhatsApp(inv.id))}
                    className={`${boton} bg-[#25D366] text-neutral-950`}
                  >
                    {inv.estado === "enviada" ? "Volver a enviar" : "Enviar por WhatsApp"}
                  </a>
                ) : null}
                {emailPendiente ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => ejecutar(() => enviarEntradasEmail(sesionId, inv.id))}
                    className={`${boton} bg-white/10`}
                  >
                    {inv.estado === "fallida" ? "Reintentar" : "Enviar email"}
                  </button>
                ) : null}
                <a href={inv.urlEntrada} target="_blank" rel="noopener" className={`${boton} bg-white/10`}>
                  Ver entrada
                </a>
                {puedeCambiar && inv.estado !== "enviando" ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => ejecutar(() => cambiarCanal(inv.id, otroCanal))}
                    className={`${boton} bg-white/5 text-muted`}
                  >
                    Usar {otroCanal === "email" ? "email" : "WhatsApp"}
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    if (confirmarQuitar === inv.id) {
                      setConfirmarQuitar(null);
                      ejecutar(() => quitarInvitado(inv.id));
                    } else {
                      setConfirmarQuitar(inv.id);
                    }
                  }}
                  className={`${boton} ${confirmarQuitar === inv.id ? "bg-puche-red text-white" : "bg-white/5 text-muted"}`}
                >
                  {confirmarQuitar === inv.id ? "¿Seguro?" : "Quitar"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
