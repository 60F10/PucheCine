import { obtenerEntrada } from "@/lib/tickets/entrada";
import { pdfEntrada } from "@/lib/tickets/imagen";

/** Entrada en PDF para descargar o imprimir. */
export async function GET(_req: Request, ctx: RouteContext<"/entrada/[token]/pdf">) {
  const { token } = await ctx.params;
  const entrada = await obtenerEntrada(token);
  if (!entrada) return new Response(null, { status: 404 });

  const pdf = await pdfEntrada(entrada);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Entrada_${entrada.ticket_id}.pdf"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
