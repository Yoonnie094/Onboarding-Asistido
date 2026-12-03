import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin } from "lucide-react";
import { AppHeader } from "@/features/dashboard/app-header";
import { Card } from "@/features/dashboard/ui";
import { FarmModuleNav } from "@/features/field-book/farm-module-nav";
import { FarmTeamSettings } from "@/features/field-book/farm-team-settings";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/database.types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Configuración del campo · GAMAC" };

function cropFromContext(value: Json): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const crop = value.crop;
  return typeof crop === "string" && crop.trim() ? crop : null;
}

export default async function FarmSettingsPage({ params }: { params: Promise<{ farmId: string }> }) {
  const { farmId } = await params;
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const [{ data: farm, error: farmError }, { data: membership, error: membershipError }, { data: team, error: teamError }] = await Promise.all([
    supabase.from("farms").select("id, name, region, commune, context, created_by").eq("id", farmId).maybeSingle(),
    supabase.from("farm_memberships").select("role").eq("farm_id", farmId).eq("user_id", user.id).eq("status", "active").maybeSingle(),
    supabase.rpc("get_farm_team", { p_farm_id: farmId }),
  ]);

  if (farmError || membershipError || teamError) throw new Error("No pudimos cargar la configuración del campo.");
  if (!farm) notFound();

  const canManageTeam = farm.created_by === user.id || membership?.role === "agricultor" || membership?.role === "administrador";
  const location = [farm.commune, farm.region].filter(Boolean).join(", ");
  const crop = cropFromContext(farm.context);

  return (
    <main className="min-h-screen">
      <AppHeader email={user.email} userId={user.id} />
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-10">
        <Link className="text-sm font-semibold text-muted-foreground hover:text-forest" href={`/dashboard/${farm.id}/cuaderno`}><ArrowLeft aria-hidden="true" className="mr-1 inline" size={16} /> Volver al campo</Link>
        <FarmModuleNav active="configuracion" farmId={farm.id} />
        <div className="mb-6 mt-4 border-b border-border pb-6">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-harvest">Ajustes del campo</p>
          <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">Configuración del campo</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Revisa quién tiene acceso y agrega a las personas que trabajan contigo.</p>
        </div>
        <Card className="mb-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mist text-forest"><MapPin aria-hidden="true" size={19} /></span>
            <div><h2 className="font-serif text-xl font-bold">{farm.name}</h2><p className="mt-1 text-sm text-muted-foreground">{location || "Ubicación por completar"}{crop ? ` · ${crop}` : ""}</p></div>
          </div>
        </Card>
        <FarmTeamSettings canManage={canManageTeam} farmId={farm.id} initialTeam={team ?? []} />
      </div>
    </main>
  );
}
