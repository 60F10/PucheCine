"use client";

import { useEffect, useState } from "react";

import type { BusquedaResultado, PeliculaResumen } from "@/lib/tmdb/types";

const DEBOUNCE_MS = 350;

type Estado =
  | { tipo: "inactivo" }
  | { tipo: "cargando" }
  | { tipo: "ok"; resultados: PeliculaResumen[] }
  | { tipo: "error"; mensaje: string };

/** Búsqueda con debounce contra /api/tmdb/search; cancela la petición anterior al teclear. */
export function useMovieSearch(query: string): Estado {
  const q = query.trim();
  const activa = q.length >= 2;
  // El estado guarda a qué búsqueda corresponde para no mostrar resultados de una anterior.
  const [respuesta, setRespuesta] = useState<{ q: string; estado: Estado } | null>(null);

  useEffect(() => {
    if (!activa) return;

    const controller = new AbortController();
    const setEstado = (estado: Estado) => setRespuesta({ q, estado });
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/tmdb/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        const body = (await res.json()) as BusquedaResultado | { error: string };
        if (!res.ok || "error" in body) {
          setEstado({ tipo: "error", mensaje: "error" in body ? body.error : "Error al buscar" });
          return;
        }
        setEstado({ tipo: "ok", resultados: body.resultados });
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error(err);
          setEstado({ tipo: "error", mensaje: "Sin conexión con el servidor" });
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, activa]);

  if (!activa) return { tipo: "inactivo" };
  return respuesta?.q === q ? respuesta.estado : { tipo: "cargando" };
}
