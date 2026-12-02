const TELEFONO_RE = /^\+?[0-9]{6,15}$/;

/**
 * Normaliza un teléfono a dígitos con prefijo internacional cuando se puede.
 * "612 34 56 78" → "+34612345678" · "0044 7700 900123" → "+447700900123".
 * Devuelve null si no parece un teléfono.
 */
export function normalizarTelefono(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let tel = raw.replace(/[\s().\-]/g, "");
  if (tel.startsWith("00")) tel = `+${tel.slice(2)}`;
  // Móvil o fijo español sin prefijo
  if (/^[6789][0-9]{8}$/.test(tel)) tel = `+34${tel}`;
  return TELEFONO_RE.test(tel) ? tel : null;
}

/** Número para https://wa.me/<número> (solo dígitos). */
export function telefonoWhatsApp(telefono: string): string {
  return telefono.replace(/\D/g, "");
}
