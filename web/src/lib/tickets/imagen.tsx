import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { PDFDocument } from "pdf-lib";
import { formatearFecha, formatearHora } from "@/lib/sesiones";
import { posterUrl } from "@/lib/tmdb/types";
import { codigoBarrasSvg, qrSvg, svgDataUri } from "./codigos";
import { type Entrada, imdbUrl } from "./entrada";

const NAVY = "#1a2a6c";
const GRADIENTE = "linear-gradient(135deg, #1a2a6c, #b21f1f, #fdbb2d)";

export const ENTRADA_ANCHO = 800;
export const ENTRADA_ALTO = 1500;

type Fuente = { name: string; data: Buffer; weight: 400 | 700; style: "normal" };
let fuentes: Promise<Fuente[]> | null = null;

/** Geist (OFL) en web/assets/fonts: la fuente por defecto de next/og no trae negrita. */
function cargarFuentes(): Promise<Fuente[]> {
  fuentes ??= (async () => {
    const dir = join(process.cwd(), "assets", "fonts");
    const [regular, bold, mono] = await Promise.all([
      readFile(join(dir, "Geist-Regular.ttf")),
      readFile(join(dir, "Geist-Bold.ttf")),
      readFile(join(dir, "GeistMono-Regular.ttf")),
    ]);
    return [
      { name: "Geist", data: regular, weight: 400, style: "normal" },
      { name: "Geist", data: bold, weight: 700, style: "normal" },
      { name: "Geist Mono", data: mono, weight: 400, style: "normal" },
    ];
  })();
  return fuentes;
}

type Opciones = { headers?: Record<string, string> };

/** Vista previa 1200×630 para el enlace en WhatsApp. */
export async function imagenVistaPrevia(e: Entrada, opts: Opciones = {}): Promise<ImageResponse> {
  return new ImageResponse(vistaPrevia(e), {
    width: 1200,
    height: 630,
    fonts: await cargarFuentes(),
    headers: opts.headers,
  });
}

/** Entrada vertical (diseño de TicketTemplate) en PNG. */
export async function imagenEntrada(e: Entrada, opts: Opciones = {}): Promise<ImageResponse> {
  return new ImageResponse(await entradaVertical(e), {
    width: ENTRADA_ANCHO,
    height: ENTRADA_ALTO,
    fonts: await cargarFuentes(),
    headers: opts.headers,
  });
}

/**
 * Entrada en PDF: el PNG vertical en una página a su medida (ancho de A5).
 * Sin Chromium, así que funciona en una función serverless de Vercel.
 */
export async function pdfEntrada(e: Entrada): Promise<Uint8Array> {
  const png = await (await imagenEntrada(e)).arrayBuffer();
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Entrada ${e.ticket_id} · ${e.titulo}`);
  pdf.setAuthor(e.nombre_cine);
  pdf.setSubject(`Entrada de ${e.nombre}`);
  const imagen = await pdf.embedPng(png);
  const ancho = 420; // ~14,8 cm (A5)
  const alto = (ancho * ENTRADA_ALTO) / ENTRADA_ANCHO;
  pdf.addPage([ancho, alto]).drawImage(imagen, { x: 0, y: 0, width: ancho, height: alto });
  return pdf.save();
}

function fechaLarga(e: Entrada): string {
  const f = formatearFecha(e.fecha);
  return `${f.charAt(0).toUpperCase()}${f.slice(1)} · ${formatearHora(e.hora)}`;
}

function vistaPrevia(e: Entrada) {
  const poster = posterUrl(e.poster_path, "w342");
  return (
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#f5f5f5", fontFamily: "Geist" }}>
      {poster ? (
        // eslint-disable-next-line @next/next/no-img-element -- Satori
        <img src={poster} width={420} height={630} style={{ objectFit: "cover" }} alt="" />
      ) : (
        <div style={{ display: "flex", width: 420, height: 630, background: GRADIENTE }} />
      )}
      <div style={{ display: "flex", flexDirection: "column", flex: 1, background: "#fff" }}>
        <div style={{ display: "flex", background: GRADIENTE, color: "#fff", padding: "24px 40px", fontSize: 34, fontWeight: 700, letterSpacing: 1 }}>
          {`${e.nombre_cine} · Entrada`}
        </div>
        <div style={{ display: "flex", flexDirection: "column", padding: "28px 40px", flex: 1, justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 50, fontWeight: 700, color: NAVY, lineHeight: 1.1 }}>{e.titulo}</div>
            <div style={{ display: "flex", fontSize: 30, color: "#333", marginTop: 20 }}>{fechaLarga(e)}</div>
            <div style={{ display: "flex", fontSize: 30, color: "#666", marginTop: 8 }}>{e.lugar}</div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 24, color: "#666" }}>Para</div>
              <div style={{ display: "flex", fontSize: 38, fontWeight: 700, color: NAVY }}>{e.nombre}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <div style={{ display: "flex", fontSize: 24, color: "#666" }}>Butaca</div>
              <div style={{ display: "flex", fontSize: 52, fontWeight: 700, color: NAVY }}>{e.butaca}</div>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", background: "#fff8e1", borderLeft: "8px solid #ffc107", padding: "14px 40px", fontSize: 22, color: "#333" }}>
          {`ID ${e.ticket_id} · Personal e intransferible`}
        </div>
      </div>
    </div>
  );
}

async function entradaVertical(e: Entrada) {
  const poster = posterUrl(e.poster_path, "w342");
  const imdb = imdbUrl(e.imdb_id);
  const qr = imdb ? svgDataUri(await qrSvg(imdb)) : null;
  const barras = svgDataUri(codigoBarrasSvg(e.ticket_id));
  const fila = (label: string, valor: string) => (
    <div style={{ display: "flex", borderBottom: "2px solid #f0f0f0", padding: "12px 0", fontSize: 26 }}>
      <div style={{ display: "flex", width: "35%", color: "#666", fontWeight: 700 }}>{`${label}:`}</div>
      <div style={{ display: "flex", flex: 1, color: "#333" }}>{valor}</div>
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#f5f5f5", padding: 30, fontFamily: "Geist" }}>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, background: "#fff", borderRadius: 20, overflow: "hidden" }}>
        <div style={{ display: "flex", justifyContent: "center", background: GRADIENTE, color: "#fff", padding: 24, fontSize: 34, fontWeight: 700, letterSpacing: 1 }}>
          {e.nombre_cine}
        </div>
        <div style={{ display: "flex", padding: "24px 30px 0", gap: 28 }}>
          {poster ? (
            // eslint-disable-next-line @next/next/no-img-element -- Satori
            <img src={poster} width={260} height={390} style={{ borderRadius: 8, objectFit: "cover" }} alt="" />
          ) : null}
          <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>
            <div style={{ display: "flex", fontSize: 42, fontWeight: 700, color: NAVY, lineHeight: 1.15 }}>{e.titulo}</div>
            {e.anio ? <div style={{ display: "flex", fontSize: 28, color: "#666", marginTop: 8 }}>{String(e.anio)}</div> : null}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", padding: "16px 30px 0" }}>
          {fila("Fecha", fechaLarga(e))}
          {fila("Lugar", e.lugar)}
          {fila("Tipo", "General")}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", margin: "20px 30px 0", padding: 16, background: "#f8f8f8", borderRadius: 10, fontSize: 28 }}>
          <div style={{ display: "flex", gap: 10 }}>
            <span style={{ color: "#666", fontWeight: 700 }}>Butaca:</span>
            <span style={{ color: NAVY, fontWeight: 700 }}>{e.butaca}</span>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <span style={{ color: "#666", fontWeight: 700 }}>ID:</span>
            <span style={{ color: "#666", fontFamily: "Geist Mono" }}>{e.ticket_id}</span>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "center", padding: "20px 30px 0" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Satori */}
          <img src={barras} height={90} width={520} alt="" />
        </div>
        <div style={{ display: "flex", justifyContent: "center", margin: "20px 30px 0", padding: "14px 0", border: "2px dashed #ccc", borderRadius: 10, background: "#f8f8f8", color: NAVY, fontSize: 32, fontFamily: "Geist Mono" }}>
          {e.nombre}
        </div>
        <div style={{ display: "flex", justifyContent: "center", margin: "20px 30px 0", padding: 14, background: "#fff8e1", borderLeft: "8px solid #ffc107", fontSize: 22, color: "#333" }}>
          Entrada exclusiva miembros de Puchero. Es personal e intransferible.
        </div>
        {qr ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: "auto", padding: 20, background: "#f8f8f8", borderTop: "2px solid #eee" }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- Satori */}
            <img src={qr} width={150} height={150} style={{ border: "3px solid #ddd", borderRadius: 8, background: "#fff" }} alt="" />
            <div style={{ display: "flex", color: "#666", fontSize: 20, marginTop: 8 }}>Escanea para más información</div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
