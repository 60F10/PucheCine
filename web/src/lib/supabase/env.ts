function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name}. Revisa web/.env.local o Vercel.`);
  }
  return value;
}

export const supabaseUrl = (): string =>
  required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);

export const supabasePublishableKey = (): string =>
  required(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );

/** Esquema Postgres de PucheCine dentro del proyecto Supabase compartido. */
export const DB_SCHEMA = "puchecine";
