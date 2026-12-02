"use client";

import { useMemo, useState, useTransition } from "react";
import { GoogleSignInButton } from "@/app/login/google-sign-in-button";
import type { CanalEnvio } from "@/lib/sesiones";
import { anadirInvitados, type NuevoInvitado, type ResultadoAccion } from "./actions";

type ContactoGoogle = {
  resourceName: string;
  nombre: string;
  emails: string[];
  telefonos: string[];
};

type Estado =
  | { tipo: "cerrado" }
  | { tipo: "cargando" }
  | { tipo: "reconectar" }
  | { tipo: "error"; mensaje: string }
  | { tipo: "listo"; contactos: ContactoGoogle[] };

type Pestana = "google" | "manual";

const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const input =
  "h-11 w-full rounded-xl border border-line bg-ink px-3 text-base text-white placeholder:text-muted focus:border-puche-gold focus:outline-none";

export function AnadirInvitados({
  sesionId,
  yaInvitados,
}: {
  sesionId: string;
  /** Emails y teléfonos ya invitados, para marcarlos. */
  yaInvitados: string[];
}) {
  const [abierto, setAbierto] = useState(false);
  const [pestana, setPestana] = useState<Pestana>("google");
  const [estado, setEstado] = useState<Estado>({ tipo: "cerrado" });
  const [busqueda, setBusqueda] = useState("");
  const [seleccion, setSeleccion] = useState<Map<string, NuevoInvitado>>(new Map());
  const [aviso, setAviso] = useState<ResultadoAccion | null>(null);
  const [pending, startTransition] = useTransition();
  const invitados = useMemo(() => new Set(yaInvitados), [yaInvitados]);

  async function cargarContactos() {
    setEstado({ tipo: "cargando" });
    try {
      const res = await fetch("/api/contactos/google", { cache: "no-store" });
      const body = (await res.json()) as { contactos?: ContactoGoogle[]; error?: string };
      if (body.error === "google_reauth") return setEstado({ tipo: "reconectar" });
      if (!res.ok || !body.contactos) {
        return setEstado({ tipo: "error", mensaje: "No se pudieron cargar tus contactos de Google." });
      }
      setEstado({ tipo: "listo", contactos: body.contactos });
    } catch {
      setEstado({ tipo: "error", mensaje: "Sin conexión. Inténtalo de nuevo." });
    }
  }

  function abrir() {
    setAbierto(true);
    setAviso(null);
    if (estado.tipo === "cerrado") void cargarContactos();
  }

  const filtrados = useMemo(() => {
    if (estado.tipo !== "listo") return [];
    const q = normalizar(busqueda.trim());
    const lista = q
      ? estado.contactos.filter(
          (c) =>
            normalizar(c.nombre).includes(q) ||
            c.emails.some((e) => e.includes(q)) ||
            c.telefonos.some((t) => t.includes(q.replace(/\s/g, ""))),
        )
      : estado.contactos;
    return lista.slice(0, 60);
  }, [estado, busqueda]);

  function alternar(c: ContactoGoogle) {
    setSeleccion((prev) => {
      const next = new Map(prev);
      if (next.has(c.resourceName)) {
        next.delete(c.resourceName);
      } else {
        const email = c.emails[0] ?? null;
        const telefono = c.telefonos[0] ?? null;
        const canal: CanalEnvio = email ? "email" : "whatsapp";
        next.set(c.resourceName, { nombre: c.nombre, email, telefono, canal });
      }
      return next;
    });
  }

  function cambiarCanal(clave: string, canal: CanalEnvio) {
    setSeleccion((prev) => {
      const actual = prev.get(clave);
      if (!actual) return prev;
      const next = new Map(prev);
      next.set(clave, { ...actual, canal });
      return next;
    });
  }

  function guardar(lista: NuevoInvitado[], alTerminar?: () => void) {
    setAviso(null);
    startTransition(async () => {
      const r = await anadirInvitados(sesionId, lista);
      setAviso(r);
      if (r.ok) alTerminar?.();
    });
  }

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={abrir}
        className="mt-3 flex h-11 w-full items-center justify-center rounded-xl border border-dashed border-puche-gold/60 text-sm font-semibold text-puche-gold active:scale-[0.98]"
      >
        + Añadir invitados
      </button>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-3 rounded-xl border border-line bg-ink/60 p-3">
      <div className="flex items-center justify-between">
        <div role="tablist" className="flex gap-1 rounded-lg bg-white/5 p-1 text-sm">
          {(["google", "manual"] as const).map((p) => (
            <button
              key={p}
              role="tab"
              type="button"
              aria-selected={pestana === p}
              onClick={() => setPestana(p)}
              className={`rounded-md px-3 py-1.5 font-semibold ${pestana === p ? "bg-white/15 text-white" : "text-muted"}`}
            >
              {p === "google" ? "Contactos" : "A mano"}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setAbierto(false)} className="px-2 text-sm text-muted">
          Cerrar
        </button>
      </div>

      {pestana === "google" ? (
        <>
          {estado.tipo === "cargando" ? (
            <div className="h-24 animate-pulse rounded-xl bg-white/5" />
          ) : null}
          {estado.tipo === "reconectar" ? (
            <div className="flex flex-col gap-2 text-sm">
              <p className="text-muted">
                El permiso de Google para leer tus contactos caduca cada hora. Vuelve a entrar para
                renovarlo.
              </p>
              <GoogleSignInButton
                next={typeof window === "undefined" ? "/" : window.location.pathname}
                label="Reconectar con Google"
              />
            </div>
          ) : null}
          {estado.tipo === "error" ? (
            <div className="flex items-center justify-between gap-2 text-sm text-red-200">
              <span>{estado.mensaje}</span>
              <button type="button" onClick={cargarContactos} className="font-semibold underline">
                Reintentar
              </button>
            </div>
          ) : null}
          {estado.tipo === "listo" ? (
            <>
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre, email o teléfono"
                className={input}
                autoComplete="off"
              />
              <ul className="max-h-80 divide-y divide-line overflow-y-auto">
                {filtrados.length === 0 ? (
                  <li className="py-3 text-sm text-muted">Ningún contacto coincide.</li>
                ) : null}
                {filtrados.map((c) => {
                  const elegido = seleccion.get(c.resourceName);
                  const yaEsta =
                    c.emails.some((e) => invitados.has(e)) || c.telefonos.some((t) => invitados.has(t));
                  return (
                    <li key={c.resourceName} className="py-2">
                      <button
                        type="button"
                        disabled={yaEsta}
                        onClick={() => alternar(c)}
                        className="flex w-full items-center gap-3 text-left disabled:opacity-40"
                      >
                        <span
                          aria-hidden
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs ${elegido ? "border-puche-gold bg-puche-gold text-neutral-900" : "border-line"}`}
                        >
                          {elegido ? "✓" : ""}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{c.nombre}</span>
                          <span className="block truncate text-xs text-muted">
                            {yaEsta ? "Ya invitado" : [c.emails[0], c.telefonos[0]].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                      </button>
                      {elegido && elegido.email && elegido.telefono ? (
                        <div className="mt-2 ml-9 flex gap-2 text-xs">
                          {(["email", "whatsapp"] as const).map((canal) => (
                            <button
                              key={canal}
                              type="button"
                              onClick={() => cambiarCanal(c.resourceName, canal)}
                              className={`rounded-full px-3 py-1 font-semibold ${elegido.canal === canal ? "bg-puche-gold text-neutral-900" : "bg-white/10 text-muted"}`}
                            >
                              {canal === "email" ? "✉️ Email" : "💬 WhatsApp"}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                disabled={seleccion.size === 0 || pending}
                onClick={() => guardar([...seleccion.values()], () => setSeleccion(new Map()))}
                className="h-11 rounded-xl bg-puche-gradient font-semibold text-white shadow-lg disabled:opacity-50"
              >
                {pending ? "Añadiendo…" : `Añadir ${seleccion.size || ""} ${seleccion.size === 1 ? "invitado" : "invitados"}`}
              </button>
            </>
          ) : null}
        </>
      ) : (
        <FormularioManual pending={pending} onGuardar={(inv, reset) => guardar([inv], reset)} />
      )}

      {aviso ? (
        <p
          role="status"
          className={`rounded-lg px-3 py-2 text-sm ${aviso.ok ? "bg-emerald-400/15 text-emerald-200" : "bg-puche-red/25 text-red-200"}`}
        >
          {aviso.mensaje}
        </p>
      ) : null}
    </div>
  );
}

function FormularioManual({
  pending,
  onGuardar,
}: {
  pending: boolean;
  onGuardar: (inv: NuevoInvitado, reset: () => void) => void;
}) {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [canal, setCanal] = useState<CanalEnvio>("email");

  const canalEfectivo: CanalEnvio = email && telefono ? canal : email ? "email" : "whatsapp";
  const valido = nombre.trim().length > 0 && (email.trim() || telefono.trim());

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valido) return;
        onGuardar(
          { nombre, email: email || null, telefono: telefono || null, canal: canalEfectivo },
          () => {
            setNombre("");
            setEmail("");
            setTelefono("");
          },
        );
      }}
    >
      <input className={input} placeholder="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} required />
      <input className={input} type="email" inputMode="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className={input} type="tel" inputMode="tel" placeholder="Teléfono (WhatsApp)" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
      {email && telefono ? (
        <div className="flex gap-2 text-xs">
          {(["email", "whatsapp"] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCanal(c)}
              className={`rounded-full px-3 py-1 font-semibold ${canal === c ? "bg-puche-gold text-neutral-900" : "bg-white/10 text-muted"}`}
            >
              {c === "email" ? "✉️ Enviar por email" : "💬 Enviar por WhatsApp"}
            </button>
          ))}
        </div>
      ) : null}
      <button
        type="submit"
        disabled={!valido || pending}
        className="h-11 rounded-xl bg-puche-gradient font-semibold text-white shadow-lg disabled:opacity-50"
      >
        {pending ? "Añadiendo…" : "Añadir invitado"}
      </button>
    </form>
  );
}
