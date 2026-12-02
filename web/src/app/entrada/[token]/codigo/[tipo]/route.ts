import { codigoBarrasPng, qrPng } from "@/lib/tickets/codigos";
import { imdbUrl, obtenerEntrada } from "@/lib/tickets/entrada";

/** PNG del código de barras o del QR para el email (Gmail no muestra SVG ni data URI). */
export async function GET(_req: Request, ctx: RouteContext<"/entrada/[token]/codigo/[tipo]">) {
  const { token, tipo } = await ctx.params;
  if (tipo !== "barras" && tipo !== "qr") return new Response(null, { status: 404 });

  const entrada = await obtenerEntrada(token);
  if (!entrada) return new Response(null, { status: 404 });

  let png: Buffer;
  if (tipo === "barras") {
    png = await codigoBarrasPng(entrada.ticket_id);
  } else {
    const imdb = imdbUrl(entrada.imdb_id);
    if (!imdb) return new Response(null, { status: 404 });
    png = await qrPng(imdb);
  }

  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
