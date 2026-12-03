"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { USER_ROLES } from "@/lib/onboarding/catalogs";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function ProfileForm({
  userId,
  email,
  username,
  initialFullName,
  initialJobTitle,
  initialPhone,
  initialUserRole,
}: {
  userId: string;
  email: string | null;
  username: string | null;
  initialFullName: string;
  initialJobTitle: string;
  initialPhone: string;
  initialUserRole: string;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialFullName);
  const [jobTitle, setJobTitle] = useState(initialJobTitle);
  const [phone, setPhone] = useState(initialPhone);
  const [userRole, setUserRole] = useState(initialUserRole);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSaved(false);

    const normalizedFullName = fullName.trim();
    if (normalizedFullName.length < 3) {
      setErrorMessage("Escribe tu nombre completo (al menos 3 caracteres).");
      return;
    }
    if (/\d/.test(normalizedFullName)) {
      setErrorMessage("El nombre completo no debería incluir números.");
      return;
    }
    if (!userRole) {
      setErrorMessage("Selecciona tu rol para continuar.");
      return;
    }

    setSaving(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("profiles")
        .update({
          full_name: normalizedFullName,
          job_title: jobTitle.trim() || null,
          phone: phone.trim() || null,
          user_role: userRole,
          updated_at: new Date().toISOString(),
        })
        .eq("id", userId)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("No encontramos tu perfil. Cierra sesión y vuelve a entrar.");

      setSaved(true);
      router.refresh();
    } catch (cause) {
      const error = cause && typeof cause === "object" ? cause as { code?: unknown; message?: unknown } : null;
      if (error?.code === "42501") {
        setErrorMessage("Supabase no permite guardar estos datos todavía. Revisa los permisos de actualización del perfil.");
      } else if (typeof error?.message === "string") {
        setErrorMessage(`No se pudo guardar el perfil: ${error.message}`);
      } else {
        setErrorMessage("No se pudo guardar el perfil. Inténtalo nuevamente.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="space-y-5" onSubmit={saveProfile}>
      <section className="rounded-[1.4rem] border border-border bg-card/90 p-5 shadow-sm sm:p-6">
        <div className="mb-5">
          <h2 className="font-serif text-xl font-bold">Información personal</h2>
          <p className="mt-1 text-sm text-muted-foreground">Completa los datos que quieras compartir con tu equipo.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2" htmlFor="profile-full-name">
            <span className="mb-2 block text-sm font-semibold">Nombre completo <span className="font-normal text-red-700">(obligatorio)</span></span>
            <input autoComplete="name" className="form-input" id="profile-full-name" maxLength={120} minLength={3} onChange={(event) => setFullName(event.target.value)} placeholder="Ej.: María José Fuentes" required value={fullName} />
          </label>

          <label className="block" htmlFor="profile-job-title">
            <span className="mb-2 block text-sm font-semibold">Ocupación o actividad <span className="font-normal text-muted-foreground">(opcional)</span></span>
            <input autoComplete="organization-title" className="form-input" id="profile-job-title" maxLength={80} onChange={(event) => setJobTitle(event.target.value)} placeholder="Ej.: cultivo de hortalizas" value={jobTitle} />
          </label>

          <label className="block" htmlFor="profile-user-role">
            <span className="mb-2 block text-sm font-semibold">Tu rol <span className="font-normal text-red-700">(obligatorio)</span></span>
            <select className="form-input" id="profile-user-role" onChange={(event) => setUserRole(event.target.value)} required value={userRole}>
              <option value="">Selecciona tu rol</option>
              {userRole && !USER_ROLES.some((role) => role.id === userRole) ? <option value={userRole}>{userRole}</option> : null}
              {USER_ROLES.map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}
            </select>
          </label>

          <label className="block sm:col-span-2" htmlFor="profile-phone">
            <span className="mb-2 block text-sm font-semibold">Teléfono <span className="font-normal text-muted-foreground">(opcional)</span></span>
            <input autoComplete="tel" className="form-input" id="profile-phone" inputMode="tel" maxLength={30} onChange={(event) => setPhone(event.target.value)} placeholder="Ej.: +56 9 1234 5678" type="tel" value={phone} />
          </label>
        </div>
      </section>

      <section className="rounded-[1.4rem] border border-border bg-mist/60 p-5 sm:p-6">
        <h2 className="font-serif text-lg font-bold">Datos de acceso</h2>
        <p className="mt-1 text-sm text-muted-foreground">El correo y el nombre de usuario identifican tu cuenta.</p>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Nombre de usuario</dt>
            <dd className="mt-1 break-words text-sm font-medium">{username || "Aún no indicado"}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Correo electrónico</dt>
            <dd className="mt-1 break-words text-sm font-medium">{email || "Aún no indicado"}</dd>
          </div>
        </dl>
      </section>

      {errorMessage ? <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{errorMessage}</p> : null}
      {saved ? <p className="flex items-center gap-2 text-sm font-medium text-forest" role="status"><CheckCircle2 aria-hidden="true" size={17} /> Perfil guardado.</p> : null}
      <Button className="w-full sm:w-auto" disabled={saving} type="submit">
        <Save aria-hidden="true" className="mr-2" size={16} />{saving ? "Guardando…" : "Guardar cambios"}
      </Button>
    </form>
  );
}
