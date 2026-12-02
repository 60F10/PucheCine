import { obtenerEntrada } from "@/lib/tickets/entrada";
import { imagenEntrada, imagenVistaPrevia } from "@/lib/tickets/imagen";

/**
 * Imagen PNG de la entrada.
 * - ?formato=og → 1200×630, vista previa del enlace en WhatsApp.
 * - por defecto → entrada vertical para guardar en la galería.
 */
export async function GET(req: Request, ctx: RouteContext<"/entrada/[token]/imagen">) {
  const { token } = await ctx.params;
  const entrada = await obtenerEntrada(token);
  if (!entrada) return new Response(null, { status: 404 });

  const headers = { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" };
  return new URL(req.url).searchParams.get("formato") === "og"
    ? imagenVistaPrevia(entrada, { headers })
    : imagenEntrada(entrada, { headers });
}
