import type { Metadata } from "next";
import Link from "next/link";

import { NuevaSesionForm } from "./nueva-sesion-form";

export const metadata: Metadata = { title: "Nueva sesión · PucheCine" };

export default function NuevaSesionPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col bg-[#f5f5f5] text-neutral-900 [color-scheme:light]">
      <header className="bg-gradient-to-br from-[#1a2a6c] via-[#b21f1f] to-[#fdbb2d] relative px-4 pb-5 pt-[max(1.25rem,env(safe-area-inset-top))] text-center text-white">
        <Link
          href="/"
          aria-label="Volver al inicio"
          className="absolute bottom-5 left-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/25 text-xl active:scale-95"
        >
          ←
        </Link>
        <p className="text-xs font-bold uppercase tracking-[0.2em] opacity-90">PucheCine</p>
        <h1 className="mt-1 text-xl font-bold tracking-wide">Nueva sesión</h1>
      </header>
      <NuevaSesionForm />
    </main>
  );
}
