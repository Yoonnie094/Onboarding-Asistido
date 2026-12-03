import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Sprout } from "lucide-react";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppHeader } from "@/features/dashboard/app-header";
import { EmptyState } from "@/features/dashboard/ui";
import { DemoFarmButton } from "@/features/dashboard/demo-farm-button";
import type { Json } from "@/lib/database.types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mis campos" };

function cropFromContext(value: Json): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const crop = value.crop;
  return typeof crop === "string" && crop.trim() ? crop : null;
}

function isDemoFarm(value: Json): boolean {
  return !!value && typeof value === "object" && !Array.isArray(value) && value.isDemo === true;
}

export default async function DashboardPage() {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const [{ data: memberships, error: membershipError }, { data: profile }] = await Promise.all([
    supabase.from("farm_memberships").select("farm_id").eq("user_id", user.id).eq("status", "active"),
    supabase.from("profiles").select("username").eq("id", user.id).maybeSingle(),
  ]);

  if (membershipError) throw new Error("No pudimos cargar tus campos.");
  const farmIds = [...new Set((memberships ?? []).map((membership) => membership.farm_id))];
  const { data: farms, error: farmsError } = farmIds.length
    ? await supabase.from("farms").select("id, name, region, commune, context").in("id", farmIds).order("name")
    : { data: [], error: null };
  if (farmsError) throw new Error("No pudimos cargar tus campos.");

  return (
    <main className="min-h-screen">
      <AppHeader email={user.email} userId={user.id} />
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8 sm:py-12">
        <section className="relative mb-9 overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#174c36] via-[#236546] to-[#52734a] px-6 py-7 text-white shadow-xl shadow-forest/15 sm:px-9 sm:py-9">
          <div aria-hidden="true" className="absolute -right-16 -top-28 h-72 w-72 rounded-full border border-white/10" />
          <div aria-hidden="true" className="absolute -right-4 -top-16 h-48 w-48 rounded-full border border-white/10" />
          <div aria-hidden="true" className="absolute -bottom-20 left-[45%] h-48 w-48 rounded-full bg-harvest/20 blur-3xl" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.15em] text-white/90">
                <Sprout aria-hidden="true" size={15} /> Tu espacio de trabajo
              </p>
              <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">
                {profile?.username ? `Hola, ${profile.username}` : "Bienvenido a GAMAC"}
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/80 sm:text-base">
                Tus campos, labores y observaciones, ordenados para acompañarte cada temporada.
              </p>
            </div>
            <Link className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" href="/onboarding">
              + Agregar campo <ArrowUpRight aria-hidden="true" size={17} />
            </Link>
          </div>
        </section>

        <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-harvest">Tu información</p>
            <h2 className="font-serif text-2xl font-bold tracking-tight sm:text-3xl">Mis campos</h2>
          </div>
          <p className="text-sm text-muted-foreground">{farms?.length ? `${farms.length} ${farms.length === 1 ? "campo registrado" : "campos registrados"}` : "Empieza con los datos que ya tienes"}</p>
        </div>

        {farms?.length ? (
          <ul className="grid gap-4 sm:grid-cols-2">
            {farms.map((farm) => (
              <li key={farm.id}>
                <Link className="group flex h-full min-h-48 flex-col rounded-[1.4rem] border border-border bg-card/90 p-6 shadow-[0_8px_28px_rgb(26_54_35_/_0.06)] backdrop-blur transition duration-200 hover:-translate-y-1 hover:border-forest/50 hover:shadow-[0_16px_38px_rgb(26_54_35_/_0.12)]" href={`/dashboard/${farm.id}/cuaderno`}>
                  <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-mist text-forest transition group-hover:scale-105">
                    <Sprout aria-hidden="true" size={23} />
                  </span>
                  <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Mi campo {isDemoFarm(farm.context) ? <span className="rounded-full bg-harvest/15 px-2 py-0.5 text-[10px] text-amber-800">Demo editable</span> : null}
                  </span>
                  <h3 className="mt-1 font-serif text-2xl font-bold">{farm.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{[farm.commune, farm.region, cropFromContext(farm.context)].filter(Boolean).join(" · ") || "Puedes completar los datos cuando quieras."}</p>
                  <span aria-hidden="true" className="mt-auto flex justify-end pt-6 text-forest transition-transform group-hover:translate-x-1"><ArrowUpRight size={18} /></span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-[1.4rem] border border-border bg-card p-6 shadow-sm sm:p-8">
            <EmptyState
              description="Empieza con el nombre, la región y la comuna de tu campo. El cultivo y otros datos los puedes completar más adelante."
              title="Todavía no agregas un campo"
              icon="🌱"
            />
            <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
              <Link className="inline-flex min-h-11 items-center justify-center rounded-xl bg-forest px-5 text-sm font-semibold text-white hover:bg-forest-dark" href="/onboarding">Crear mi campo</Link>
              <DemoFarmButton />
            </div>
            <p className="mt-3 text-center text-xs text-muted-foreground">El ejemplo se guarda en tu cuenta y puedes editar sus datos como si fueran tuyos.</p>
          </div>
        )}
      </div>
    </main>
  );
}
