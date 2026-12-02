export function Brand({ size = "md" }: { size?: "md" | "lg" }) {
  const text = size === "lg" ? "text-4xl" : "text-xl";
  return (
    <span className={`${text} font-bold tracking-wide`}>
      🎬 Puche<span className="text-puche-gold">Cine</span>
    </span>
  );
}
