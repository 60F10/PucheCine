import "server-only";
import { headers } from "next/headers";

/**
 * URL pública de la app para los enlaces de las entradas.
 * Prioridad: NEXT_PUBLIC_SITE_URL → dominio de producción de Vercel → cabeceras de la petición.
 */
export async function siteUrl(): Promise<string> {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");

  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export function entradaUrl(base: string, token: string): string {
  return `${base}/entrada/${token}`;
}
