import "server-only";
import { normalizarTelefono } from "@/lib/telefono";

export type ContactoGoogle = {
  resourceName: string;
  nombre: string;
  emails: string[];
  telefonos: string[];
};

export class GoogleAuthError extends Error {}

type RawPerson = {
  resourceName: string;
  names?: { displayName?: string }[];
  emailAddresses?: { value?: string }[];
  phoneNumbers?: { value?: string; canonicalForm?: string }[];
};

type RawConnections = { connections?: RawPerson[]; nextPageToken?: string };

const ENDPOINT = "https://people.googleapis.com/v1/people/me/connections";
const MAX_PAGINAS = 5;

function unicos(valores: (string | null | undefined)[]): string[] {
  return [...new Set(valores.filter((v): v is string => Boolean(v)))];
}

/** Contactos de Google del usuario con al menos un email o un teléfono. */
export async function listarContactosGoogle(accessToken: string): Promise<ContactoGoogle[]> {
  const contactos: ContactoGoogle[] = [];
  let pageToken: string | undefined;

  for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
    const url = new URL(ENDPOINT);
    url.searchParams.set("personFields", "names,emailAddresses,phoneNumbers");
    url.searchParams.set("pageSize", "1000");
    url.searchParams.set("sortOrder", "FIRST_NAME_ASCENDING");
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (res.status === 401 || res.status === 403) {
      throw new GoogleAuthError(`Google rechazó el token (${res.status})`);
    }
    if (!res.ok) throw new Error(`People API respondió ${res.status}`);

    const data = (await res.json()) as RawConnections;
    for (const p of data.connections ?? []) {
      const emails = unicos((p.emailAddresses ?? []).map((e) => e.value?.trim().toLowerCase()));
      const telefonos = unicos(
        (p.phoneNumbers ?? []).map((t) => normalizarTelefono(t.canonicalForm ?? t.value)),
      );
      if (emails.length === 0 && telefonos.length === 0) continue;
      const nombre = p.names?.[0]?.displayName?.trim() || emails[0] || telefonos[0];
      contactos.push({ resourceName: p.resourceName, nombre, emails, telefonos });
    }

    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }

  return contactos;
}
