import type { Metadata } from "next";
import { Brand } from "@/components/brand";

export const metadata: Metadata = { title: "Sin conexión" };

export default function OfflinePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <Brand size="lg" />
      <p className="text-5xl" aria-hidden="true">
        📡
      </p>
      <h1 className="text-xl font-semibold">Sin conexión</h1>
      <p className="max-w-xs text-sm text-muted">
        PucheCine necesita internet para buscar películas y enviar entradas. Vuelve a intentarlo
        cuando recuperes la conexión.
      </p>
    </main>
  );
}
