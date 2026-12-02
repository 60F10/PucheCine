import "server-only";
import bwipjs from "bwip-js/node";
import QRCode from "qrcode";

/** Código de barras Code128 del ID de entrada, en SVG. */
export function codigoBarrasSvg(texto: string): string {
  return bwipjs.toSVG({ bcid: "code128", text: texto, height: 12, scale: 2, includetext: false });
}

/** Código de barras Code128 en PNG (para el email: Gmail no muestra SVG). */
export function codigoBarrasPng(texto: string): Promise<Buffer> {
  return bwipjs.toBuffer({ bcid: "code128", text: texto, height: 12, scale: 3, includetext: false });
}

export function qrSvg(texto: string): Promise<string> {
  return QRCode.toString(texto, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
}

export function qrPng(texto: string): Promise<Buffer> {
  return QRCode.toBuffer(texto, { type: "png", margin: 1, width: 300, errorCorrectionLevel: "M" });
}

export function svgDataUri(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
