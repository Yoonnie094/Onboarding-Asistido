"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SamplerImport } from "@/features/onboarding/team/sampler-import";
import type { TeamInvite } from "@/lib/onboarding/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type ExistingSampler = TeamInvite & { status: string };

export function SamplerManager({ farmId, samplers, blockCodes }: { farmId: string; samplers: ExistingSampler[]; blockCodes: string[] }) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);

  async function importSamplers(invites: TeamInvite[]) {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase.rpc("import_farm_samplers", {
      p_farm_id: farmId,
      p_samplers: invites.map((invite) => ({ fullName: invite.fullName, email: invite.email, blockCodes: invite.blockCodes })),
    });
    if (error) {
      if (error.code === "PGRST202" || error.code === "42883") throw new Error("Hay que actualizar GAMAC en Supabase para habilitar la importación del equipo.");
      throw new Error(error.message || "No pudimos guardar la lista de muestreadores.");
    }
    setNotice(data ? `Guardamos ${data} ${data === 1 ? "muestreador" : "muestreadores"}.` : "La lista ya estaba registrada en este campo.");
    router.refresh();
  }

  return <section className="mt-6 rounded-[1.4rem] border border-border bg-card p-5 shadow-sm sm:p-6">
    <div className="mb-4"><p className="text-xs font-bold uppercase tracking-[0.16em] text-harvest">Equipo de campo</p><h2 className="mt-1 font-serif text-xl font-bold">Muestreadores</h2><p className="mt-1 text-sm text-muted-foreground">Carga una lista para agregar personas y asignarles cuarteles. La invitación se comparte por fuera de GAMAC.</p></div>
    {samplers.length ? <ul className="mb-4 grid gap-2 sm:grid-cols-2">{samplers.map((sampler) => <li className="rounded-xl border border-border bg-background p-3 text-sm" key={sampler.email}><strong className="block">{sampler.fullName || "Muestreador"}</strong><span className="text-muted-foreground">{sampler.email}</span><span className="mt-1 block text-xs text-muted-foreground">{sampler.status === "accepted" ? "Ya tiene acceso" : "Pendiente de registro"}{sampler.blockCodes.length ? ` · ${sampler.blockCodes.join(", ")}` : " · Sin cuarteles asignados"}</span></li>)}</ul> : <p className="mb-4 rounded-xl bg-mist/70 px-4 py-3 text-sm text-muted-foreground">Todavía no hay muestreadores en este campo.</p>}
    <SamplerImport blockCodes={blockCodes} onImport={importSamplers} team={samplers} />
    {notice ? <p className="mt-3 rounded-xl border border-forest/20 bg-mist px-4 py-3 text-sm text-forest-dark" role="status">{notice}</p> : null}
  </section>;
}
