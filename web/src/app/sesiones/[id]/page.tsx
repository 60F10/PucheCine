import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/app-header";
import { EstadoBadge } from "@/components/estado-badge";
import {
  ESTADO_SESION,
  formatearFecha,
  formatearHora,
  obtenerSesion,
  type SesionDetalle,
} from "@/lib/sesiones";
import { entradaUrl, siteUrl } from "@/lib/site-url";
import { telefonoWhatsApp } from "@/lib/telefono";
import { mensajeWhatsApp } from "@/lib/tickets/email";
import { ETIQUETA_AUTORIA, ETIQUETA_TIPO, posterUrl } from "@/lib/tmdb/types";
import { AnadirInvitados } from "./anadir-invitados";
import { InvitadosLista, type InvitacionVista } from "./invitados-lista";

export const metadata: Metadata = { title: "Sesión" };

function vistaInvitaciones(sesion: SesionDetalle, base: string): InvitacionVista[] {
  return sesion.invitaciones.map((inv) => {
    const url = entradaUrl(base, inv.token_publico);
    const texto = mensajeWhatsApp({ ...sesion, nombre: inv.nombre, butaca: inv.butaca }, url);
    return {
      id: inv.id,
      nombre: inv.nombre,
      email: inv.email,
      telefono: inv.telefono,
      canal: inv.canal,
      butaca: inv.butaca,
      ticketId: inv.ticket_id,
      estado: inv.estado_envio,
      abierta: inv.abierta_at !== null,
      ultimoError: inv.ultimo_error,
      urlEntrada: url,
      whatsappHref: inv.telefono
        ? `https://wa.me/${telefonoWhatsApp(inv.telefono)}?text=${encodeURIComponent(texto)}`
        : null,
    };
  });
}

export default function SesionPage({ params }: PageProps<"/sesiones/[id]">) {
  return (
    <>
      <AppHeader title="Detalle de la sesión" backHref="/sesiones" />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-5 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface" />}>
          <DetalleSesion params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function DetalleSesion({ params }: Pick<PageProps<"/sesiones/[id]">, "params">) {
  const { id } = await params;
  const sesion = await obtenerSesion(id);
  if (!sesion) notFound();

  const poster = posterUrl(sesion.poster_path, "w342");
  const base = await siteUrl();

  return (
    <>
      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        {poster ? (
          // eslint-disable-next-line @next/next/no-img-element -- póster externo de TMDB
          <img src={poster} alt={`Póster de ${sesion.titulo}`} className="mx-auto max-h-96 w-full object-cover" />
        ) : null}
        <div className="flex flex-col gap-3 p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xl font-bold">
              {sesion.titulo}
              {sesion.anio ? <span className="font-normal text-muted"> ({sesion.anio})</span> : null}
            </h2>
            <EstadoBadge texto={ESTADO_SESION[sesion.estado]} tono={sesion.estado === "enviada" ? "ok" : "aviso"} />
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="font-semibold text-muted">Tipo</dt>
            <dd>{ETIQUETA_TIPO[sesion.tipo_contenido]}</dd>
            {sesion.director ? (
              <>
                <dt className="font-semibold text-muted">{ETIQUETA_AUTORIA[sesion.tipo_contenido]}</dt>
                <dd>{sesion.director}</dd>
              </>
            ) : null}
            <dt className="font-semibold text-muted">Fecha</dt>
            <dd className="first-letter:uppercase">{formatearFecha(sesion.fecha)}</dd>
            <dt className="font-semibold text-muted">Hora</dt>
            <dd>{formatearHora(sesion.hora)}</dd>
            <dt className="font-semibold text-muted">Lugar</dt>
            <dd>{sesion.lugar}</dd>
          </dl>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h3 className="font-semibold">Invitados ({sesion.invitaciones.length})</h3>
        <InvitadosLista sesionId={sesion.id} invitaciones={vistaInvitaciones(sesion, base)} />
        <AnadirInvitados
          sesionId={sesion.id}
          yaInvitados={sesion.invitaciones.flatMap((i) => [i.email, i.telefono].filter((v): v is string => v !== null))}
        />
      </section>
    </>
  );
}
