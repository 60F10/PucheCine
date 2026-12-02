import Link from "next/link";
import { Brand } from "./brand";

/** Cabecera de las pantallas internas, con vuelta a la anterior. */
export function AppHeader({ title, backHref = "/" }: { title: string; backHref?: string }) {
  return (
    <header className="bg-puche-gradient px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-4 shadow-lg">
      <div className="mx-auto flex max-w-xl items-center gap-3">
        <Link
          href={backHref}
          aria-label="Volver"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/25 text-xl text-white active:scale-95"
        >
          ←
        </Link>
        <div className="min-w-0">
          <Brand />
          <h1 className="truncate text-sm font-semibold text-white/90">{title}</h1>
        </div>
      </div>
    </header>
  );
}
