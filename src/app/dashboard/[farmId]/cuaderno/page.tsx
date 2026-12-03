import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/features/dashboard/app-header";
import { FieldBook } from "@/features/field-book/field-book";
import { FarmModuleNav } from "@/features/field-book/farm-module-nav";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cuaderno de campo · GAMAC" };

export default async function FieldBookPage({ params }: { params: Promise<{ farmId: string }> }) {
  const { farmId } = await params;
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const [{ data: farm, error: farmError }, { data: entries, error: entriesError }, { data: blocks, error: blocksError }] = await Promise.all([
    supabase.from("farms").select("id, name").eq("id", farmId).maybeSingle(),
    supabase.from("field_entries").select("*").eq("farm_id", farmId).order("recorded_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("blocks").select("code, name, species, variety, rootstock, planting_year, density, area_ha, irrigation, geometry, source").eq("farm_id", farmId).order("code"),
  ]);

  if (farmError || entriesError || blocksError) throw new Error("No pudimos cargar el cuaderno de campo.");
  if (!farm) notFound();

  return (
    <main className="min-h-screen">
      <AppHeader email={user.email} userId={user.id} />
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-10">
        <Link className="text-sm font-semibold text-muted-foreground hover:text-forest" href="/dashboard">← Mis campos</Link>
        <FarmModuleNav active="cuadernos" farmId={farm.id} />
        <div className="mb-6 mt-4 border-b border-border pb-6">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-forest">{farm.name}</p>
          <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">Mi cuaderno de campo</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Guarda labores y observaciones de tu temporada. Los apuntes se sincronizan cuando hay conexión y puedes descargarlos en una planilla.</p>
        </div>
        <FieldBook farmId={farm.id} farmName={farm.name} initialBlocks={blocks ?? []} initialEntries={entries ?? []} userId={user.id} />
      </div>
    </main>
  );
}
