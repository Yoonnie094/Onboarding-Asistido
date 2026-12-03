import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MoonStar } from "lucide-react";
import { AppHeader } from "@/features/dashboard/app-header";
import { Card } from "@/features/dashboard/ui";
import { ThemeToggle } from "@/components/theme-toggle";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Configuración" };

export default async function SettingsPage() {
  const user = await requireAuthenticatedUser();

  return (
    <main className="min-h-screen">
      <AppHeader email={user.email} userId={user.id} />
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-12">
        <Link className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition hover:text-forest" href="/dashboard">
          <ArrowLeft aria-hidden="true" size={16} /> Volver a mis campos
        </Link>
        <div className="mb-7">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-harvest">Preferencias</p>
          <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">Configuración</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Ajusta GAMAC para que te resulte cómodo en tu día a día.</p>
        </div>

        <Card>
          <div className="flex items-center justify-between gap-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mist text-forest">
                <MoonStar aria-hidden="true" size={19} />
              </span>
              <div>
                <h2 className="font-semibold">Apariencia</h2>
                <p className="mt-1 text-sm leading-5 text-muted-foreground">Cambia entre modo claro y oscuro. Tu elección se guarda en este navegador.</p>
              </div>
            </div>
            <ThemeToggle />
          </div>
        </Card>
      </div>
    </main>
  );
}
