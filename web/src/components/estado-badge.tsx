const TONOS = {
  neutro: "bg-white/10 text-muted",
  ok: "bg-emerald-400/15 text-emerald-300",
  aviso: "bg-puche-gold/15 text-puche-gold",
  error: "bg-puche-red/25 text-red-200",
} as const;

export type Tono = keyof typeof TONOS;

export function EstadoBadge({ texto, tono }: { texto: string; tono: Tono }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${TONOS[tono]}`}
    >
      {texto}
    </span>
  );
}
