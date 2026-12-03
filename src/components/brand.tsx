import Link from "next/link";
import { Sprout } from "lucide-react";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      aria-label="GAMAC, inicio"
      className={`inline-flex items-center gap-3 ${light ? "text-white" : "text-foreground"}`}
      href="/"
    >
      <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-forest to-forest-dark text-white shadow-md shadow-forest/20">
        <Sprout size={23} strokeWidth={2.2} />
      </span>
      <span className="leading-tight">
        <span className="block text-lg font-bold tracking-tight">GAMAC</span>
        <span className={`block text-[10px] font-medium tracking-wide ${light ? "text-white/70" : "text-muted-foreground"}`}>
          Gestión simple para tu campo
        </span>
      </span>
    </Link>
  );
}
