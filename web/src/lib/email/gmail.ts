import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

export type CorreoSaliente = {
  para: string;
  nombreRemitente: string;
  asunto: string;
  html: string;
  texto: string;
  adjuntos?: { nombre: string; contenido: Uint8Array; tipo: string }[];
};

export class EmailConfigError extends Error {}

let transporter: Transporter | null = null;

function credenciales() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) {
    throw new EmailConfigError(
      "Faltan GMAIL_USER o GMAIL_APP_PASSWORD en las variables de entorno.",
    );
  }
  // Google muestra la contraseña de aplicación en bloques de 4 separados por espacios.
  return { user, pass: pass.replace(/\s+/g, "") };
}

function getTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: credenciales(),
    });
  }
  return transporter;
}

/** Envía un correo con la cuenta de Gmail configurada. Devuelve el Message-ID. */
export async function enviarCorreo(correo: CorreoSaliente): Promise<string> {
  const { user } = credenciales();
  const info = await getTransporter().sendMail({
    from: { name: correo.nombreRemitente, address: user },
    to: correo.para,
    subject: correo.asunto,
    html: correo.html,
    text: correo.texto,
    attachments: correo.adjuntos?.map((a) => ({
      filename: a.nombre,
      content: Buffer.from(a.contenido),
      contentType: a.tipo,
    })),
  });
  return info.messageId;
}
