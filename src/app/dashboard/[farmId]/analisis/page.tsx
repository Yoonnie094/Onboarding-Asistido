import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CalendarDays, CircleHelp, ClipboardCheck, MapPin, Sprout, Tag } from "lucide-react";
import { AppHeader } from "@/features/dashboard/app-header";
import { FarmModuleNav } from "@/features/field-book/farm-module-nav";
import { Card, KpiCard } from "@/features/dashboard/ui";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database, Json } from "@/lib/database.types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Análisis del campo · GAMAC" };

type Entry = Database["public"]["Tables"]["field_entries"]["Row"];

function objectValue(value: Json | null | undefined): Record<string, Json | undefined> {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function stringValue(value: Json | undefined): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function localDateISO(date: Date) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Santiago" }).format(date);
}

function formatDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" });
}

function getRecordLabel(type: Entry["record_type"]) {
  const labels: Record<Entry["record_type"], string> = {
    labor: "Labores",
    observation: "Observaciones",
    irrigation: "Riegos",
    harvest: "Cosechas",
    application: "Aplicaciones",
    other: "Otros",
  };
  return labels[type];
}

export default async function FarmAnalysisPage({ params }: { params: Promise<{ farmId: string }> }) {
  const { farmId } = await params;
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const [{ data: farm, error: farmError }, { data: entries, error: entriesError }] = await Promise.all([
    supabase.from("farms").select("id, name, region, commune, context").eq("id", farmId).maybeSingle(),
    supabase.from("field_entries").select("*").eq("farm_id", farmId).order("recorded_on", { ascending: false }).order("created_at", { ascending: false }),
  ]);

  if (farmError || entriesError) throw new Error("No pudimos analizar los datos de tu campo.");
  if (!farm) notFound();

  const context = objectValue(farm.context);
  const isDemo = context.isDemo === true;
  const crop = stringValue(context.crop);
  const resources = objectValue(context.resources ?? null);
  const hasBlocks = stringValue(resources.has_blocks);
  const hasMap = resources.has_map === true;
  const hasSpreadsheet = resources.has_spreadsheet === true;
  const hasHelpers = resources.has_helpers === true;
  const allEntries = entries ?? [];

  const today = localDateISO(new Date());
  const cutoffDate = new Date(`${today}T12:00:00Z`);
  cutoffDate.setUTCDate(cutoffDate.getUTCDate() - 29);
  const cutoff = cutoffDate.toISOString().slice(0, 10);
  const recentEntries = allEntries.filter((entry) => entry.recorded_on >= cutoff && entry.recorded_on <= today);
  const activeDays = new Set(recentEntries.map((entry) => entry.recorded_on)).size;
  const sectorCount = new Set(allEntries.map((entry) => entry.block_label?.trim()).filter((label): label is string => Boolean(label))).size;
  const typeCounts = allEntries.reduce<Partial<Record<Entry["record_type"], number>>>((counts, entry) => {
    counts[entry.record_type] = (counts[entry.record_type] ?? 0) + 1;
    return counts;
  }, {});
  const harvestsWithoutQuantity = allEntries.filter((entry) => entry.record_type === "harvest" && entry.quantity === null).length;

  const status = allEntries.length === 0
    ? "Información inicial"
    : recentEntries.length > 0
      ? "Con actividad reciente"
      : "Sin registros recientes";
  const statusDescription = allEntries.length === 0
    ? `Ya registraste ${crop ? `el cultivo de ${crop}` : "los datos básicos"}${farm.commune ? ` en ${farm.commune}` : ""}, pero todavía no hay anotaciones para revisar la actividad.`
    : recentEntries.length > 0
      ? `Hay ${recentEntries.length} ${recentEntries.length === 1 ? "apunte" : "apuntes"} en el cuaderno durante los últimos 30 días, distribuidos en ${activeDays} ${activeDays === 1 ? "día" : "días"}.`
      : `El cuaderno tiene ${allEntries.length} ${allEntries.length === 1 ? "apunte" : "apuntes"}, pero ninguno de los últimos 30 días.`;

  const recommendations: string[] = [];
  if (!crop) recommendations.push("Completa el cultivo principal del campo para dar contexto a tus registros.");
  if (allEntries.length === 0) recommendations.push("Anota una labor, un riego, una observación o una cosecha para iniciar el seguimiento.");
  else if (recentEntries.length === 0) recommendations.push("Agrega un apunte reciente para mantener actualizado el seguimiento de la temporada.");
  else if (activeDays === 1) recommendations.push("Cuando registres una actividad, agrega la fecha y el sector para comparar cómo cambia el campo con el tiempo.");
  if (hasBlocks === "si" && allEntries.length > 0 && allEntries.some((entry) => !entry.block_label?.trim())) {
    recommendations.push("Asocia tus apuntes a un cuartel o sector cuando corresponda; así podrás comparar cada parte del campo.");
  }
  if (harvestsWithoutQuantity > 0) recommendations.push("En tus próximos registros de cosecha, agrega cantidad y unidad para llevar un seguimiento de la producción.");
  if (recommendations.length === 0) recommendations.push("Sigue registrando labores, riegos, observaciones y cosechas con su fecha y sector cuando corresponda.");

  const resourcesMentioned = [
    hasMap ? "Mapa" : null,
    hasSpreadsheet ? "Planilla" : null,
    hasHelpers ? "Personas que ayudan" : null,
  ].filter((item): item is string => item !== null);

  return (
    <main className="min-h-screen">
      <AppHeader email={user.email} userId={user.id} />
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-10">
        <Link className="text-sm font-semibold text-muted-foreground hover:text-forest" href="/dashboard">← Mis campos</Link>
        <FarmModuleNav active="analisis" farmId={farm.id} />

        <div className="mb-6 border-b border-border pb-6">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-forest">{farm.name}</p>
          {isDemo ? <p className="mb-2 inline-flex rounded-full bg-harvest/15 px-3 py-1 text-xs font-semibold text-amber-900">Campo de ejemplo · los registros no son mediciones reales</p> : null}
          <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">Análisis del campo</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Un resumen sencillo a partir de los datos que has registrado en GAMAC.</p>
        </div>

        <div className="space-y-5">
          <Card className="overflow-hidden border-forest/20 bg-gradient-to-br from-mist via-card to-card">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-forest text-white"><Sprout aria-hidden="true" size={22} /></span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-forest">Estado del seguimiento</p>
                  <h2 className="mt-1 font-serif text-2xl font-bold">{status}</h2>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{statusDescription}</p>
                </div>
              </div>
              {allEntries[0] ? <p className="shrink-0 text-xs text-muted-foreground">Último apunte: {formatDate(allEntries[0].recorded_on)}</p> : null}
            </div>
          </Card>

          <section aria-label="Resumen de actividad" className="grid gap-3 sm:grid-cols-3">
            <KpiCard label="Apuntes · últimos 30 días" value={recentEntries.length} hint="Según las fechas de tu cuaderno" accent />
            <KpiCard label="Días con actividad" value={activeDays} hint="Días distintos con apuntes recientes" />
            <KpiCard label="Sectores registrados" value={sectorCount} hint="Sectores escritos en tus apuntes" />
          </section>

          <Card>
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mist text-forest"><ClipboardCheck aria-hidden="true" size={19} /></span>
              <div className="min-w-0 flex-1">
                <h2 className="font-serif text-xl font-bold">Datos considerados</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <p className="flex items-center gap-2 text-sm"><Sprout aria-hidden="true" className="text-forest" size={16} /><span><strong>Cultivo:</strong> {crop ?? "Aún no indicado"}</span></p>
                  <p className="flex items-center gap-2 text-sm"><MapPin aria-hidden="true" className="text-forest" size={16} /><span><strong>Ubicación:</strong> {[farm.commune, farm.region].filter(Boolean).join(", ") || "Aún no indicada"}</span></p>
                  <p className="flex items-center gap-2 text-sm"><Tag aria-hidden="true" className="text-forest" size={16} /><span><strong>Cuarteles:</strong> {hasBlocks === "si" ? "Sí" : hasBlocks === "no" ? "No" : "Sin información"}</span></p>
                  <p className="flex items-center gap-2 text-sm"><CalendarDays aria-hidden="true" className="text-forest" size={16} /><span><strong>Cuaderno:</strong> {allEntries.length} {allEntries.length === 1 ? "apunte" : "apuntes"}</span></p>
                </div>
                {resourcesMentioned.length ? <p className="mt-3 text-sm text-muted-foreground">Recursos que tienes: {resourcesMentioned.join(" · ")}</p> : null}
                {Object.entries(typeCounts).length ? (
                  <ul className="mt-4 flex flex-wrap gap-2" aria-label="Apuntes por tipo">
                    {Object.entries(typeCounts).map(([type, count]) => <li className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground" key={type}>{getRecordLabel(type as Entry["record_type"])}: {count}</li>)}
                  </ul>
                ) : null}
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-harvest/15 text-amber-800"><ArrowRight aria-hidden="true" size={19} /></span>
              <div className="min-w-0 flex-1">
                <h2 className="font-serif text-xl font-bold">Siguientes pasos sugeridos</h2>
                <ul className="mt-3 space-y-2.5">
                  {recommendations.map((recommendation) => <li className="flex gap-2.5 text-sm leading-6 text-muted-foreground" key={recommendation}><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-forest" />{recommendation}</li>)}
                </ul>
                <Link className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-forest px-4 py-2 text-sm font-semibold text-white transition hover:bg-forest/90" href={`/dashboard/${farm.id}/cuaderno`}>
                  Ir al cuaderno <ArrowRight aria-hidden="true" size={16} />
                </Link>
              </div>
            </div>
          </Card>

          <div className="flex items-start gap-3 rounded-2xl border border-border bg-mist/70 p-4 text-sm leading-6 text-muted-foreground">
            <CircleHelp aria-hidden="true" className="mt-0.5 shrink-0 text-forest" size={18} />
            <p>Este análisis describe tus registros; todavía no diagnostica la salud de las plantas ni recomienda tratamientos. Para que el resumen sea más útil, anota fechas, labores, riegos, cosechas y observaciones por sector cuando corresponda.</p>
          </div>
        </div>
      </div>
    </main>
  );
}
