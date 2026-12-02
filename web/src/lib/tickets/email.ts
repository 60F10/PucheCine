import "server-only";
import { escapeHtml } from "@/lib/html";
import { formatearFecha, formatearHora } from "@/lib/sesiones";
import { ETIQUETA_AUTORIA, posterUrl } from "@/lib/tmdb/types";
import type { Entrada } from "./entrada";
import { imdbUrl } from "./entrada";

export type EmailEntrada = { asunto: string; html: string; texto: string };

type Urls = { entrada: string; qr: string | null; barras: string };

/**
 * Port de Assets/Templates/EmailTemplate.html. Todos los datos variables pasan
 * por escapeHtml; las URL se construyen aquí a partir de campos validados por la BD.
 */
export function renderEmailEntrada(e: Entrada, urls: Urls): EmailEntrada {
  const h = escapeHtml;
  const poster = posterUrl(e.poster_path, "w500");
  const imdb = imdbUrl(e.imdb_id);
  const fecha = formatearFecha(e.fecha);
  const fechaCap = fecha.charAt(0).toUpperCase() + fecha.slice(1);
  const hora = formatearHora(e.hora);
  const cine = e.nombre_cine;

  const fila = (label: string, valor: string) => `
                                <tr>
                                    <td width="35%" style="padding: 8px 5px; color: #666; font-weight: bold; border-bottom: 1px solid #f0f0f0;">${h(label)}:</td>
                                    <td style="padding: 8px 5px; border-bottom: 1px solid #f0f0f0;">${h(valor)}</td>
                                </tr>`;

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Entrada de cine — ${h(e.nombre)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f5f5f5; font-family: Arial, sans-serif;">
    <table width="100%" border="0" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto;">
        <tr>
            <td style="padding: 20px;">
                <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                    <tr>
                        <td style="background: #c5580f; color: white; padding: 25px 20px; text-align: center; font-weight: bold; font-size: 24px; border-radius: 12px 12px 0 0;">
                            ${h(cine)} 🎬
                        </td>
                    </tr>
                    <tr><td style="height: 8px;"></td></tr>
${poster ? `                    <tr>
                        <td style="text-align: center; padding: 20px; background-color: #000;">
                            <img src="${h(poster)}" alt="Póster de ${h(e.titulo)}" style="max-width: 300px; width: 100%; height: auto; border: 2px solid #fff;">
                        </td>
                    </tr>
` : ""}                    <tr>
                        <td style="text-align: center; padding: 15px 20px 5px 20px;">
                            <h1 style="margin: 0; color: #1a2a6c; font-size: 28px; font-weight: bold;">${h(e.titulo)}</h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 0 20px;">
                            <table width="100%" border="0" cellpadding="0" cellspacing="0">${[
                              fila(e.tipo_contenido === "serie" ? "Serie" : "Película", e.titulo),
                              e.director ? fila(ETIQUETA_AUTORIA[e.tipo_contenido], e.director) : "",
                              fila("Fecha", fechaCap),
                              fila("Hora", hora),
                              fila("Lugar", e.lugar),
                              fila("Tipo", "General"),
                            ].join("")}
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 15px 20px;">
                            <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8f8f8; border: 1px solid #e0e0e0;">
                                <tr>
                                    <td style="padding: 12px 15px;">
                                        <table width="100%" border="0" cellpadding="0" cellspacing="0">
                                            <tr>
                                                <td width="50%" style="color: #666; font-weight: bold;">Butaca:</td>
                                                <td width="50%" style="color: #666; font-weight: bold;">ID Entrada:</td>
                                            </tr>
                                            <tr>
                                                <td style="color: #1a2a6c; font-weight: bold; font-size: 18px;">${h(e.butaca)}</td>
                                                <td style="color: #666; font-family: monospace;">${h(e.ticket_id)}</td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td style="text-align: center; padding: 10px 20px;">
                            <img src="${h(urls.barras)}" alt="Código de barras ${h(e.ticket_id)}" style="height: 60px; max-width: 100%;">
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 0 20px 15px 20px;">
                            <div style="text-align: center; font-size: 18px; font-family: 'Courier New', monospace; color: #1a2a6c; background-color: #f8f8f8; padding: 12px 0; border: 1px dashed #ccc;">
                                ${h(e.nombre)}
                            </div>
                        </td>
                    </tr>
                    <tr>
                        <td style="text-align: center; padding: 0 20px 20px 20px;">
                            <a href="${h(urls.entrada)}" style="display: inline-block; background: #1a2a6c; color: #ffffff; text-decoration: none; font-weight: bold; padding: 14px 28px; border-radius: 8px;">Ver mi entrada</a>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 0 20px 20px 20px;">
                            <div style="text-align: center; padding: 12px; background-color: #fff8e1; border-left: 4px solid #ffc107;">
                                <p style="margin: 0; font-style: italic; color: #333;">
                                    Entrada exclusiva miembros de Puchero. Es personal e intransferible.
                                </p>
                            </div>
                        </td>
                    </tr>
${imdb && urls.qr ? `                    <tr>
                        <td style="text-align: center; padding: 20px; background: #f8f8f8; border-top: 1px solid #eee;">
                            <a href="${h(imdb)}" target="_blank">
                                <img src="${h(urls.qr)}" alt="QR IMDb" style="width: 120px; height: 120px; border: 2px solid #ddd; background: white;">
                            </a>
                            <p style="color: #666; margin: 8px 0 0 0; font-size: 14px;">Escanea para más información</p>
                        </td>
                    </tr>
` : ""}                    <tr>
                        <td style="background-color: #f0f0f0; color: #666; padding: 20px; text-align: center; font-size: 13px; line-height: 1.5; border-radius: 0 0 12px 12px;">
                            <p style="margin: 0 0 10px 0;">Se ruega estar antes del inicio de la proyección.</p>
                            <p style="margin: 0 0 10px 0;">Se ruega no hablar durante la proyección.</p>
                            <p style="margin: 0 0 10px 0;">Por favor no usar móviles ni luces que molesten.</p>
                            <p style="margin: 0; font-weight: bold;">Disfruta la película 🍿</p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;

  const texto = [
    `Hola ${e.nombre}, aquí tienes tu entrada para ${e.titulo}.`,
    "",
    `Fecha: ${fechaCap}`,
    `Hora: ${hora}`,
    `Lugar: ${e.lugar}`,
    `Butaca: ${e.butaca}`,
    `ID: ${e.ticket_id}`,
    "",
    `Tu entrada: ${urls.entrada}`,
    "",
    "Entrada exclusiva miembros de Puchero. Es personal e intransferible.",
  ].join("\n");

  return { asunto: `🎬 Tu entrada para ${e.titulo} · ${cine}`, html, texto };
}

/** Mensaje prellenado de WhatsApp. El enlace genera la vista previa con la imagen de la entrada. */
export function mensajeWhatsApp(e: Pick<Entrada, "nombre" | "titulo" | "fecha" | "hora" | "lugar" | "butaca">, url: string): string {
  const nombre = e.nombre.split(/\s+/)[0];
  return [
    `¡Hola ${nombre}! 🎬 Aquí tienes tu entrada para *${e.titulo}*.`,
    `📅 ${formatearFecha(e.fecha)} a las ${formatearHora(e.hora)}`,
    `📍 ${e.lugar} · Butaca ${e.butaca}`,
    "",
    url,
  ].join("\n");
}
