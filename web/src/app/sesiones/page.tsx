import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppHeader } from "@/components/app-header";
import { EstadoBadge, type Tono } from "@/components/estado-badge";
import {
  ESTADO_SESION,
  formatearFecha,
  formatearHora,
  listarSesiones,
  type SesionEstado,
} from "@/lib/sesiones";
import { posterUrl } from "@/lib/tmdb/types";

export const metadata: Metadata = { title: "Historial" };

const TONO_SESION: Record<SesionEstado, Tono> = {
  borrador: "aviso",
  enviada: "ok",
  cancelada: "neutro",
};

export default function HistorialPage() {
  return (
    <>
      <AppHeader title="Historial de sesiones" />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-3 px-4 py-5 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <Suspense fallback={<ListaSkeleton />}>
          <ListaSesiones />
        </Suspense>
      </main>
    </>
  );
}

async function ListaSesiones() {
  const sesiones = await listarSesiones();

  if (sesiones.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-line bg-surface p-8 text-center">
        <p className="text-4xl" aria-hidden="true">
          🍿
        </p>
        <p className="text-sm text-muted">Aún no has creado ninguna sesión.</p>
        <Link
          href="/sesiones/nueva"
          className="rounded-xl bg-puche-gold px-4 py-3 text-sm font-bold text-ink active:scale-95"
        >
          Crear la primera
        </Link>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {sesiones.map((sesion) => {
        const poster = posterUrl(sesion.poster_path, "w92");
        return (
          <li key={sesion.id}>
            <Link
              href={`/sesiones/${sesion.id}`}
              className="flex gap-3 rounded-2xl border border-line bg-surface p-3 active:scale-[0.99]"
            >
              {poster ? (
                // eslint-disable-next-line @next/next/no-img-element -- póster externo de TMDB
                <img src={poster} alt="" width={56} height={84} className="h-21 w-14 rounded-md object-cover" />
              ) : (
                <div className="flex h-21 w-14 items-center justify-center rounded-md bg-white/10 text-2xl">🎬</div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="truncate font-semibold">
                    {sesion.titulo}
                    {sesion.anio ? <span className="font-normal text-muted"> ({sesion.anio})</span> : null}
                  </h2>
                  <EstadoBadge texto={ESTADO_SESION[sesion.estado]} tono={TONO_SESION[sesion.estado]} />
                </div>
                <p className="mt-1 text-sm text-muted first-letter:uppercase">
                  {formatearFecha(sesion.fecha)} · {formatearHora(sesion.hora)}
                </p>
                <p className="truncate text-sm text-muted">{sesion.lugar}</p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function ListaSkeleton() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-27 animate-pulse rounded-2xl bg-surface" />
      ))}
    </>
  );
}
