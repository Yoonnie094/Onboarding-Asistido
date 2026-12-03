"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MEMBERSHIP_ROLES, type MembershipRoleId } from "@/lib/onboarding/catalogs";
import type { Database } from "@/lib/database.types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type TeamRow = Database["public"]["Functions"]["get_farm_team"]["Returns"][number];

function roleLabel(role: string) {
  return MEMBERSHIP_ROLES.find((item) => item.id === role)?.label ?? role;
}

function displayName(person: TeamRow) {
  return person.full_name?.trim() || person.email || "Persona del campo";
}

export function FarmTeamSettings({ farmId, initialTeam, canManage }: { farmId: string; initialTeam: TeamRow[]; canManage: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<MembershipRoleId>("muestreador");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const activePeople = initialTeam.filter((person) => person.kind === "member" && person.status === "active");
  const pendingInvites = initialTeam.filter((person) => person.kind === "invitation" && person.status === "pending");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: inviteError } = await supabase.rpc("invite_farm_member", {
        p_farm_id: farmId,
        p_email: email.trim().toLowerCase(),
        p_full_name: fullName.trim() || null,
        p_role: role,
      });
      if (inviteError) {
        if (inviteError.code === "PGRST202" || inviteError.code === "42883") throw new Error("Falta aplicar la actualización de invitaciones en Supabase.");
        if (inviteError.code === "42501") throw new Error("Tu rol no permite administrar el equipo de este campo.");
        if (inviteError.code === "22023") throw new Error(inviteError.message);
        throw new Error("No pudimos guardar la invitación. Revisa el correo e inténtalo nuevamente.");
      }
      const connected = data?.[0]?.is_connected ?? false;
      setNotice(connected
        ? `${fullName.trim() || email.trim()} ya tiene cuenta y ahora puede entrar a este campo.`
        : `Invitación guardada. ${fullName.trim() || email.trim()} tendrá acceso al crear una cuenta con ese mismo correo.`);
      setEmail("");
      setFullName("");
      setRole("muestreador");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos guardar la invitación. Inténtalo nuevamente.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[1.4rem] border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mist text-forest"><UserPlus aria-hidden="true" size={19} /></span>
          <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-harvest">Accesos</p><h2 className="mt-1 font-serif text-xl font-bold">Invitar a una persona</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">Escribe su correo y elige un rol. Si aún no tiene cuenta, podrá entrar al campo cuando se registre usando ese correo.</p></div>
        </div>
        {canManage ? (
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => void submit(event)}>
            <div><label className="mb-1.5 block text-sm font-semibold" htmlFor="invite-name">Nombre <span className="font-normal text-muted-foreground">(opcional)</span></label><input autoComplete="name" className="form-input" id="invite-name" maxLength={120} onChange={(event) => setFullName(event.target.value)} placeholder="Ej.: Camila Rojas" value={fullName} /></div>
            <div><label className="mb-1.5 block text-sm font-semibold" htmlFor="invite-email">Correo <span className="text-cherry">(obligatorio)</span></label><input autoComplete="email" className="form-input" id="invite-email" onChange={(event) => setEmail(event.target.value)} placeholder="persona@correo.cl" required type="email" value={email} /></div>
            <div><label className="mb-1.5 block text-sm font-semibold" htmlFor="invite-role">Rol en el campo</label><select className="form-input" id="invite-role" onChange={(event) => setRole(event.target.value as MembershipRoleId)} value={role}>{MEMBERSHIP_ROLES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></div>
            <div className="flex items-end"><Button className="w-full sm:w-auto" disabled={saving || !email.trim()} type="submit">{saving ? "Guardando…" : "Guardar invitación"}</Button></div>
          </form>
        ) : <p className="rounded-xl bg-mist/70 p-4 text-sm text-muted-foreground">Solo la persona dueña o administradora del campo puede agregar gente.</p>}
        {canManage ? <p className="mt-3 text-xs leading-5 text-muted-foreground">GAMAC no envía el correo automáticamente. Comparte la invitación por tu medio habitual; la persona debe registrarse con el mismo correo.</p> : null}
        {error ? <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p> : null}
        {notice ? <p className="mt-4 rounded-xl border border-forest/20 bg-mist px-4 py-3 text-sm text-forest-dark" role="status">{notice}</p> : null}
      </section>

      <section className="rounded-[1.4rem] border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mist text-forest"><UsersRound aria-hidden="true" size={19} /></span><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-harvest">Personas</p><h2 className="mt-1 font-serif text-xl font-bold">Gente conectada y pendiente</h2></div></div>
        <div className="grid gap-6 lg:grid-cols-2">
          <TeamGroup empty="Todavía no hay personas conectadas." people={activePeople} title={`Con acceso (${activePeople.length})`} />
          <TeamGroup empty="No hay invitaciones pendientes." people={pendingInvites} title={`Esperando que creen su cuenta (${pendingInvites.length})`} />
        </div>
      </section>
    </div>
  );
}

function TeamGroup({ title, empty, people }: { title: string; empty: string; people: TeamRow[] }) {
  return <div>
    <h3 className="mb-3 text-sm font-semibold">{title}</h3>
    {people.length ? <ul className="space-y-2">{people.map((person, index) => <li className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-3" key={`${person.email ?? person.user_id}-${index}`}><span className="min-w-0"><span className="block truncate text-sm font-semibold">{displayName(person)}</span>{person.full_name && person.email ? <span className="block truncate text-xs text-muted-foreground">{person.email}</span> : null}</span><span className="shrink-0 rounded-full bg-mist px-2.5 py-1 text-xs font-semibold text-forest">{roleLabel(person.role)}</span></li>)}</ul> : <p className="rounded-xl border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">{empty}</p>}
  </div>;
}
