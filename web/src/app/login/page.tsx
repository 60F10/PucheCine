import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { safeNextPath } from "@/lib/safe-redirect";
import { GoogleSignInButton } from "./google-sign-in-button";

export const metadata: Metadata = { title: "Entrar" };

const ERRORS: Record<string, string> = {
  missing_code: "Google no devolvió el código de acceso. Vuelve a intentarlo.",
  exchange_failed: "No se pudo completar el inicio de sesión. Vuelve a intentarlo.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex flex-1 flex-col">
      <div className="bg-puche-gradient px-6 pt-[max(env(safe-area-inset-top),3rem)] pb-16 text-center">
        <Brand size="lg" />
        <p className="mt-3 text-sm text-white/85">Tu cine en casa, con entradas de verdad.</p>
      </div>

      <section className="-mt-8 flex flex-1 flex-col items-center px-6">
        <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-xl">
          <h1 className="text-lg font-semibold">Inicia sesión</h1>
          <p className="mt-1 mb-6 text-sm text-muted">
            Usamos tu cuenta de Google para guardar tu historial y elegir invitados desde tus
            contactos.
          </p>
          <Suspense fallback={<div className="h-12 rounded-xl bg-white/10" />}>
            <LoginForm searchParams={searchParams} />
          </Suspense>
        </div>
      </section>
    </main>
  );
}

async function LoginForm({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  const errorKey = typeof params.error === "string" ? params.error : null;
  const errorMessage = errorKey ? (ERRORS[errorKey] ?? "Error al iniciar sesión.") : null;

  return (
    <>
      {errorMessage && (
        <p role="alert" className="mb-4 rounded-lg bg-puche-red/20 px-3 py-2 text-sm text-red-200">
          {errorMessage}
        </p>
      )}
      <GoogleSignInButton next={next} />
    </>
  );
}
