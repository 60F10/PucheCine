import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatearFecha, formatearHora } from "@/lib/sesiones";
import { siteUrl } from "@/lib/site-url";
import { codigoBarrasSvg, qrSvg, svgDataUri } from "@/lib/tickets/codigos";
import { imdbUrl, obtenerEntrada, registrarApertura, TOKEN_RE } from "@/lib/tickets/entrada";
import { ETIQUETA_AUTORIA, posterUrl } from "@/lib/tmdb/types";

/** Previsualizadores de enlaces: no cuentan como "entrada abierta". */
const BOT_RE =
  /bot|crawl|spider|preview|whatsapp|facebookexternalhit|facebookcatalog|telegram|slack|discord|google-|twitter|linkedin|skypeuri|vkshare|applebot|embedly/i;

export async function generateMetadata({ params }: PageProps<"/entrada/[token]">): Promise<Metadata> {
  const { token } = await params;
  const entrada = TOKEN_RE.test(token) ? await obtenerEntrada(token) : null;
  if (!entrada) return { title: "Entrada no encontrada", robots: { index: false } };

  const titulo = `Entrada de ${entrada.nombre} · ${entrada.titulo}`;
  const descripcion = `${formatearFecha(entrada.fecha)} a las ${formatearHora(entrada.hora)} · ${entrada.lugar} · Butaca ${entrada.butaca}`;
  const imagen = `/entrada/${token}/imagen?formato=og`;

  return {
    metadataBase: new URL(await siteUrl()),
    title: titulo,
    description: descripcion,
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      title: `🎬 ${entrada.titulo} · ${entrada.nombre_cine}`,
      description: `Entrada para ${entrada.nombre}. ${descripcion}`,
      images: [{ url: imagen, width: 1200, height: 630, alt: titulo }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function EntradaPage({ params }: PageProps<"/entrada/[token]">) {
  return (
    <main className="flex min-h-dvh justify-center bg-[#f5f5f5] px-4 py-5 text-[#333] [color-scheme:light] print:bg-white">
      <Suspense fallback={<div className="h-[80dvh] w-full max-w-[600px] animate-pulse rounded-xl bg-white" />}>
        <Entrada params={params} />
      </Suspense>
    </main>
  );
}

async function Entrada({ params }: Pick<PageProps<"/entrada/[token]">, "params">) {
  const { token } = await params;
  const entrada = await obtenerEntrada(token);
  if (!entrada) notFound();

  const ua = (await headers()).get("user-agent") ?? "";
  if (!BOT_RE.test(ua)) await registrarApertura(token);

  const poster = posterUrl(entrada.poster_path, "w500");
  const imdb = imdbUrl(entrada.imdb_id);
  const qr = imdb ? svgDataUri(await qrSvg(imdb)) : null;
  const barras = svgDataUri(codigoBarrasSvg(entrada.ticket_id));
  const cancelada = entrada.sesion_estado === "cancelada";

  const filas: [string, string][] = [
    [entrada.tipo_contenido === "serie" ? "Serie" : "Película", entrada.titulo],
    ...(entrada.director ? [[ETIQUETA_AUTORIA[entrada.tipo_contenido], entrada.director] as [string, string]] : []),
    ["Fecha", formatearFecha(entrada.fecha)],
    ["Hora", formatearHora(entrada.hora)],
    ["Lugar", entrada.lugar],
    ["Tipo", "General"],
  ];

  return (
    <div className="flex w-full max-w-[600px] flex-col gap-4">
      <article className="relative overflow-hidden rounded-xl bg-white shadow-[0_4px_20px_rgba(0,0,0,0.1)] print:shadow-none">
        {cancelada ? (
          <div className="absolute inset-x-0 top-16 z-10 -rotate-6 bg-[#b21f1f] py-2 text-center font-bold tracking-widest text-white uppercase">
            Sesión cancelada
          </div>
        ) : null}

        <header className="bg-puche-gradient p-5 text-center font-bold tracking-wide text-white">
          {entrada.nombre_cine} 🎬
        </header>

        {poster ? (
          <div className="flex justify-center border-b-2 border-[#eee] bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element -- póster externo de TMDB */}
            <img src={poster} alt={`Póster de ${entrada.titulo}`} className="block max-h-[500px] w-full max-w-[400px] rounded-[5px] object-cover" />
          </div>
        ) : null}

        <div className="p-5">
          <h1 className="my-2.5 text-center text-[22px] font-bold text-[#1a2a6c]">{entrada.titulo}</h1>

          <table className="w-full border-collapse">
            <tbody>
              {filas.map(([label, valor]) => (
                <tr key={label}>
                  <td className="w-[35%] border-b border-[#f0f0f0] px-1.5 py-2.5 align-top font-bold text-[#666]">{label}:</td>
                  <td className="border-b border-[#f0f0f0] px-1.5 py-2.5 align-top first-letter:uppercase">{valor}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-4 flex justify-between rounded-md bg-[#f8f8f8] p-2.5">
            <div>
              <span className="font-bold text-[#666]">Butaca: </span>
              <span className="font-bold text-[#1a2a6c]">{entrada.butaca}</span>
            </div>
            <div>
              <span className="font-bold text-[#666]">ID: </span>
              <span className="font-mono text-[#666]">{entrada.ticket_id}</span>
            </div>
          </div>

          <div className="my-4 flex justify-center bg-white p-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element -- SVG generado en el servidor */}
            <img src={barras} alt={`Código de barras ${entrada.ticket_id}`} className="h-16 max-w-full" />
          </div>

          <div className="mt-5 rounded-lg border border-dashed border-[#ccc] bg-[#f8f8f8] py-3 text-center font-mono text-lg text-[#1a2a6c]">
            {entrada.nombre}
          </div>

          <p className="mt-5 rounded-md border-l-4 border-[#ffc107] bg-[#fff8e1] p-2.5 text-center">
            Entrada exclusiva miembros de Puchero. Es personal e intransferible.
          </p>
        </div>

        {imdb && qr ? (
          <div className="border-t border-[#eee] bg-[#f8f8f8] p-5 text-center">
            <a href={imdb} target="_blank" rel="noopener noreferrer" className="inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element -- SVG generado en el servidor */}
              <img src={qr} alt="QR IMDb" className="h-[120px] w-[120px] rounded-md border-2 border-[#ddd] bg-white" />
            </a>
            <p className="mt-2 text-[#666]">Escanea para más información</p>
          </div>
        ) : null}

        <footer className="bg-[#f0f0f0] p-4 text-center text-[13px] leading-normal text-[#666]">
          <p>Se ruega estar antes del inicio de la proyección.</p>
          <p>Se ruega no hablar durante la proyección.</p>
          <p>Por favor no usar móviles ni luces que molesten.</p>
          <p>Disfruta la película 🍿</p>
        </footer>
      </article>

      <div className="grid grid-cols-2 gap-3 print:hidden">
        <a
          href={`/entrada/${token}/imagen`}
          download={`Entrada_${entrada.ticket_id}.png`}
          className="flex h-12 items-center justify-center rounded-xl bg-[#1a2a6c] font-semibold text-white shadow-lg active:scale-[0.98]"
        >
          Guardar imagen
        </a>
        <a
          href={`/entrada/${token}/pdf`}
          download={`Entrada_${entrada.ticket_id}.pdf`}
          className="flex h-12 items-center justify-center rounded-xl border-2 border-[#1a2a6c] font-semibold text-[#1a2a6c] active:scale-[0.98]"
        >
          Descargar PDF
        </a>
      </div>
    </div>
  );
}
