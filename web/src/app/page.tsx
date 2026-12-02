import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { getCurrentUser } from "@/lib/auth";

export default function HomePage() {
  return (
    <>
      <header className="bg-puche-gradient px-5 pt-[max(env(safe-area-inset-top),1rem)] pb-5 shadow-lg">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <Brand />
          <Suspense fallback={<div className="h-9 w-9 rounded-full bg-white/20" />}>
            <UserMenu />
          </Suspense>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-5 py-6 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <Suspense fallback={<div className="h-7 w-48 rounded bg-white/10" />}>
          <Greeting />
        </Suspense>

        <ActionCard
          emoji="🎟️"
          title="Nueva sesión"
          description="Busca la película, elige invitados y envía las entradas."
          soon
        />
        <ActionCard
          emoji="🗂️"
          title="Historial"
          description="Consulta sesiones pasadas, asistentes y estado de las invitaciones."
          soon
        />
      </main>
    </>
  );
}

async function Greeting() {
  const user = await getCurrentUser();
  const firstName = user.name.split(" ")[0];
  return <h1 className="text-2xl font-semibold">Hola, {firstName} 👋</h1>;
}

async function UserMenu() {
  const user = await getCurrentUser();
  return (
    <form action="/auth/signout" method="post" className="flex items-center gap-2">
      {user.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- avatar externo de Google
        <img
          src={user.avatarUrl}
          alt=""
          width={36}
          height={36}
          referrerPolicy="no-referrer"
          className="h-9 w-9 rounded-full border-2 border-white/70"
        />
      ) : null}
      <button
        type="submit"
        className="rounded-lg bg-black/25 px-3 py-2 text-xs font-semibold text-white backdrop-blur active:scale-95"
      >
        Salir
      </button>
    </form>
  );
}

function ActionCard({
  emoji,
  title,
  description,
  soon = false,
}: {
  emoji: string;
  title: string;
  description: string;
  soon?: boolean;
}) {
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-line bg-surface p-5">
      <span className="text-3xl" aria-hidden="true">
        {emoji}
      </span>
      <div className="flex-1">
        <h2 className="flex items-center gap-2 font-semibold">
          {title}
          {soon && (
            <span className="rounded-full bg-puche-gold/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-puche-gold uppercase">
              Próximamente
            </span>
          )}
        </h2>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
    </div>
  );
}
