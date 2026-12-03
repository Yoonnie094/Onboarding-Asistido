import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Settings } from "lucide-react";
import { AppHeader } from "@/features/dashboard/app-header";
import { linkButtonClasses } from "@/features/dashboard/ui";
import { ProfileForm } from "@/features/dashboard/profile-form";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mi perfil" };

export default async function ProfilePage() {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("username, full_name, job_title, phone, user_role")
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw new Error("No pudimos cargar tu perfil.");

  return (
    <main className="min-h-screen">
      <AppHeader email={user.email} userId={user.id} />
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-12">
        <Link className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition hover:text-forest" href="/dashboard">
          <ArrowLeft aria-hidden="true" size={16} /> Volver a mis campos
        </Link>
        <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-harvest">Mi cuenta</p>
            <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">Mi perfil</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Completa tu información para que GAMAC y tu equipo sepan quién eres.</p>
          </div>
          <Link className={linkButtonClasses.secondary} href="/dashboard/configuracion">
            <Settings aria-hidden="true" className="mr-2" size={16} /> Configuración
          </Link>
        </div>

        <ProfileForm
          email={user.email}
          initialFullName={profile?.full_name ?? ""}
          initialJobTitle={profile?.job_title ?? ""}
          initialPhone={profile?.phone ?? ""}
          initialUserRole={profile?.user_role ?? ""}
          userId={user.id}
          username={profile?.username ?? null}
        />
      </div>
    </main>
  );
}
