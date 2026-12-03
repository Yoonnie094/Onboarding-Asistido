import Link from "next/link";
import { BookOpen, ChartNoAxesCombined, Settings2 } from "lucide-react";

type FarmModule = "cuadernos" | "analisis" | "configuracion";

export function FarmModuleNav({ farmId, active }: { farmId: string; active: FarmModule }) {
  const items: Array<{ id: FarmModule; href: string; label: string; icon: React.ReactNode }> = [
    { id: "cuadernos", href: `/dashboard/${farmId}/cuaderno`, label: "Cuadernos", icon: <BookOpen aria-hidden="true" size={17} /> },
    { id: "analisis", href: `/dashboard/${farmId}/analisis`, label: "Análisis", icon: <ChartNoAxesCombined aria-hidden="true" size={17} /> },
    { id: "configuracion", href: `/dashboard/${farmId}/configuracion`, label: "Configuración", icon: <Settings2 aria-hidden="true" size={17} /> },
  ];

  return (
    <nav aria-label="Módulos del campo" className="mb-6 flex w-fit max-w-full gap-1 rounded-2xl border border-border bg-card p-1.5">
      {items.map((item) => (
        <Link
          aria-current={active === item.id ? "page" : undefined}
          className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition sm:px-4 ${
            active === item.id ? "bg-forest text-white shadow-sm" : "text-muted-foreground hover:bg-mist hover:text-foreground"
          }`}
          href={item.href}
          key={item.id}
        >
          {item.icon}
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
