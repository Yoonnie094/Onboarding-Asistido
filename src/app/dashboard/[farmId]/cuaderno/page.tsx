import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/features/dashboard/app-header";
import { FieldBook } from "@/features/field-book/field-book";
import type { ExistingSampler } from "@/features/field-book/sampler-manager";
import { FarmModuleNav } from "@/features/field-book/farm-module-nav";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cuaderno de campo · GAMAC" };

export default async function FieldBookPage({ params }: { params: Promise<{ farmId: string }> }) {
  const { farmId } = await params;
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const [{ data: farm, error: farmError }, { data: entries, error: entriesError }, { data: blocks, error: blocksError }, { data: team, error: teamError }] = await Promise.all([
    supabase.from("farms").select("id, name, context").eq("id", farmId).maybeSingle(),
    supabase.from("field_entries").select("*").eq("farm_id", farmId).order("recorded_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("blocks").select("code, name, species, variety, rootstock, planting_year, density, area_ha, irrigation, geometry, source").eq("farm_id", farmId).order("code"),
    supabase.rpc("get_farm_team", { p_farm_id: farmId }),
  ]);

  if (farmError || entriesError || blocksError || teamError) throw new Error("No pudimos cargar el cuaderno de campo.");
  if (!farm) notFound();
  const isDemo = farm.context && typeof farm.context === "object" && !Array.isArray(farm.context) && farm.context.isDemo === true;
  const samplers = (team ?? []).filter((member) => member.role === "muestreador" && member.email).map((member): ExistingSampler => ({
    fullName: member.full_name ?? "",
    email: member.email!,
    role: "muestreador",
    blockCodes: member.block_codes,
    status: member.status,
  }));

  return (
    <main className="min-h-screen">
      <AppHeader email={user.email} userId={user.id} />
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-10">
        <Link className="text-sm font-semibold text-muted-foreground hover:text-forest" href="/dashboard">← Mis campos</Link>
        <FarmModuleNav active="cuadernos" farmId={farm.id} />
        <div className="mb-6 mt-4 border-b border-border pb-6">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-forest">{farm.name}</p>
          {isDemo ? <p className="mb-2 inline-flex rounded-full bg-harvest/15 px-3 py-1 text-xs font-semibold text-amber-900">Campo de ejemplo · datos ilustrativos y editables</p> : null}
          <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">Mi cuaderno de campo</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Guarda labores y observaciones de tu temporada. Los apuntes se sincronizan cuando hay conexión y puedes descargarlos en una planilla.</p>
        </div>
        <FieldBook farmId={farm.id} farmName={farm.name} initialBlocks={blocks ?? []} initialEntries={entries ?? []} initialSamplers={samplers} userId={user.id} />
      </div>
    </main>
  );
}
