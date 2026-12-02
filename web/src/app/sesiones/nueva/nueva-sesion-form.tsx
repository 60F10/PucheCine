"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import {
  ETIQUETA_AUTORIA,
  ETIQUETA_TIPO,
  posterUrl,
  type PeliculaDetalle,
  type PeliculaResumen,
  type TipoContenido,
} from "@/lib/tmdb/types";

import { crearSesion, type CrearSesionState } from "./actions";
import { useMovieSearch } from "./use-movie-search";

const LUGAR_KEY = "puchecine:ultimo-lugar";

function hoyISO(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

function leerLugar(): string {
  try {
    return localStorage.getItem(LUGAR_KEY) ?? "";
  } catch {
    return "";
  }
}

function guardarLugar(lugar: string): void {
  try {
    localStorage.setItem(LUGAR_KEY, lugar);
  } catch {
    // Sin almacenamiento (modo privado): no pasa nada, solo no se recuerda.
  }
}

export function NuevaSesionForm() {
  const [query, setQuery] = useState("");
  const [elegida, setElegida] = useState<PeliculaResumen | null>(null);
  const fechaRef = useRef<HTMLInputElement>(null);
  const lugarRef = useRef<HTMLInputElement>(null);
  const [state, formAction, pending] = useActionState<CrearSesionState, FormData>(crearSesion, {});
  const busqueda = useMovieSearch(elegida ? "" : query);

  // Valores por defecto que dependen del dispositivo (fecha local y último lugar):
  // se rellenan en cliente para no fijarlos en el prerender y sin pisar lo ya escrito.
  useEffect(() => {
    if (fechaRef.current && !fechaRef.current.value) fechaRef.current.value = hoyISO();
    if (lugarRef.current && !lugarRef.current.value) lugarRef.current.value = leerLugar();
  }, []);

  return (
    <form
      action={formAction}
      onSubmit={() => guardarLugar(lugarRef.current?.value.trim() ?? "")}
      className="flex flex-1 flex-col gap-5 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      {/* ── 1. Película ─────────────────────────────────────────── */}
      <section className="rounded-xl bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.08)]">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-[#1a2a6c]">1. Película o serie</h2>

        {elegida ? (
          <PeliculaElegida resumen={elegida} onCambiar={() => setElegida(null)} />
        ) : (
          <>
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoFocus
              placeholder="Busca una película o serie…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-3 text-base text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-[#1a2a6c] focus:ring-2 focus:ring-[#1a2a6c]/20"
            />
            <ResultadosBusqueda estado={busqueda} onElegir={setElegida} />
          </>
        )}
        <input type="hidden" name="tmdbId" value={elegida?.tmdbId ?? ""} />
        <input type="hidden" name="tipo" value={elegida?.tipo ?? ""} />
        <ErrorCampo mensaje={state.campos?.tmdbId} />
      </section>

      {/* ── 2. Cuándo y dónde ───────────────────────────────────── */}
      <section className="rounded-xl bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.08)]">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-[#1a2a6c]">2. Cuándo y dónde</h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm font-semibold text-neutral-600">
            Fecha
            <input
              type="date"
              name="fecha"
              required
              ref={fechaRef}
              className="rounded-lg border border-neutral-300 bg-white px-3 py-3 text-base font-normal text-neutral-900 placeholder:text-neutral-400"
            />
            <ErrorCampo mensaje={state.campos?.fecha} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold text-neutral-600">
            Hora
            <input
              type="time"
              name="hora"
              required
              defaultValue="21:30"
              className="rounded-lg border border-neutral-300 bg-white px-3 py-3 text-base font-normal text-neutral-900 placeholder:text-neutral-400"
            />
            <ErrorCampo mensaje={state.campos?.hora} />
          </label>
        </div>
        <label className="mt-3 flex flex-col gap-1 text-sm font-semibold text-neutral-600">
          Lugar
          <input
            type="text"
            name="lugar"
            required
            maxLength={120}
            autoComplete="off"
            placeholder="Salón de casa, terraza…"
            ref={lugarRef}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-3 text-base font-normal text-neutral-900 placeholder:text-neutral-400"
          />
          <ErrorCampo mensaje={state.campos?.lugar} />
        </label>
      </section>

      {state.error && (
        <p role="alert" className="rounded-lg border-l-4 border-[#b21f1f] bg-red-50 px-3 py-2 text-sm text-[#b21f1f]">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || !elegida}
        className="sticky bottom-[max(1rem,env(safe-area-inset-bottom))] mt-auto rounded-xl bg-[#1a2a6c] py-4 text-base font-bold text-white shadow-lg active:scale-[0.99] disabled:bg-neutral-400 disabled:shadow-none"
      >
        {pending ? "Guardando…" : "Crear sesión"}
      </button>
    </form>
  );
}

function ResultadosBusqueda({
  estado,
  onElegir,
}: {
  estado: ReturnType<typeof useMovieSearch>;
  onElegir: (p: PeliculaResumen) => void;
}) {
  if (estado.tipo === "inactivo") return null;
  if (estado.tipo === "cargando") return <p className="mt-3 text-sm text-neutral-500">Buscando…</p>;
  if (estado.tipo === "error") return <p className="mt-3 text-sm text-[#b21f1f]">{estado.mensaje}</p>;
  if (estado.resultados.length === 0) {
    return <p className="mt-3 text-sm text-neutral-500">Sin resultados en TMDB.</p>;
  }

  return (
    <ul className="mt-3 divide-y divide-neutral-100">
      {estado.resultados.map((p) => (
        <li key={`${p.tipo}-${p.tmdbId}`}>
          <button
            type="button"
            onClick={() => onElegir(p)}
            className="flex w-full items-center gap-3 py-2 text-left active:bg-neutral-50"
          >
            <Poster path={p.posterPath} className="h-[69px] w-[46px] shrink-0" />
            <span className="min-w-0">
              <span className="block truncate font-semibold text-neutral-900">{p.titulo}</span>
              <span className="block truncate text-sm text-neutral-500">
                <TipoBadge tipo={p.tipo} /> {p.anio ?? "s. f."}
                {p.tituloOriginal !== p.titulo && ` · ${p.tituloOriginal}`}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function PeliculaElegida({ resumen, onCambiar }: { resumen: PeliculaResumen; onCambiar: () => void }) {
  const [detalle, setDetalle] = useState<PeliculaDetalle | "error" | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/tmdb/titulo/${resumen.tipo}/${resumen.tmdbId}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        setDetalle((await res.json()) as PeliculaDetalle);
      })
      .catch(() => {
        if (!controller.signal.aborted) setDetalle("error");
      });
    return () => controller.abort();
  }, [resumen.tipo, resumen.tmdbId]);

  const ficha =
    detalle === null
      ? "Cargando ficha…"
      : detalle === "error"
        ? "No se pudo cargar la ficha"
        : `${ETIQUETA_AUTORIA[resumen.tipo]}: ${detalle.director ?? "Desconocido"}`;
  const extra =
    typeof detalle === "object" && detalle
      ? [
          detalle.temporadas && `${detalle.temporadas} temporada${detalle.temporadas === 1 ? "" : "s"}`,
          detalle.duracionMin && `${detalle.duracionMin} min${resumen.tipo === "serie" ? "/episodio" : ""}`,
        ]
          .filter(Boolean)
          .join(" · ")
      : "";

  return (
    <div className="flex gap-3">
      <Poster path={resumen.posterPath} className="h-[138px] w-[92px] shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="font-bold text-neutral-900">{resumen.titulo}</p>
        <p className="text-sm text-neutral-500">
          <TipoBadge tipo={resumen.tipo} /> {resumen.anio ?? "s. f."}
        </p>
        <p className="mt-1 text-sm text-neutral-700">{ficha}</p>
        {extra && <p className="text-sm text-neutral-500">{extra}</p>}
        <button
          type="button"
          onClick={onCambiar}
          className="mt-auto self-start text-sm font-semibold text-[#b21f1f] underline underline-offset-2"
        >
          Cambiar título
        </button>
      </div>
    </div>
  );
}

function Poster({ path, className }: { path: string | null; className: string }) {
  const src = posterUrl(path, "w185");
  if (!src) {
    return <div className={`${className} rounded bg-neutral-200`} aria-hidden />;
  }
  // eslint-disable-next-line @next/next/no-img-element -- evita configurar remotePatterns para image.tmdb.org en esta versión
  return <img src={src} alt="" loading="lazy" className={`${className} rounded object-cover`} />;
}

function TipoBadge({ tipo }: { tipo: TipoContenido }) {
  const color = tipo === "serie" ? "bg-[#b21f1f]/10 text-[#b21f1f]" : "bg-[#1a2a6c]/10 text-[#1a2a6c]";
  return (
    <span className={`mr-1 inline-block rounded px-1.5 py-px text-[11px] font-bold uppercase tracking-wide ${color}`}>
      {ETIQUETA_TIPO[tipo]}
    </span>
  );
}

function ErrorCampo({ mensaje }: { mensaje?: string }) {
  return mensaje ? <span className="text-xs font-normal text-[#b21f1f]">{mensaje}</span> : null;
}
