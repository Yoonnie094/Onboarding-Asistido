"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { COMMUNES_BY_REGION, REGIONS, type RegionId } from "@/lib/onboarding/catalogs";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const RESOURCE_QUESTIONS = [
  { id: "has_map", label: "Tengo un mapa del campo o de los cuarteles" },
  { id: "has_spreadsheet", label: "Llevo algunos datos en una planilla" },
  { id: "has_helpers", label: "Otras personas trabajan conmigo en el campo" },
] as const;

export function FirstFieldForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [region, setRegion] = useState<RegionId | "">("");
  const [commune, setCommune] = useState("");
  const [communeNotListed, setCommuneNotListed] = useState(false);
  const [crop, setCrop] = useState("");
  const [hasBlocks, setHasBlocks] = useState("");
  const [resources, setResources] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw authError ?? new Error("Sesión no disponible");
      const regionLabel = REGIONS.find((option) => option.id === region)?.label;
      if (!regionLabel || !commune.trim()) throw new Error("Completa la región y la comuna");

      const { error: createError } = await supabase.rpc("create_personal_farm", {
        p_name: name.trim(),
        p_region: regionLabel,
        p_commune: commune.trim(),
        p_crop: crop.trim() || null,
        p_resources: {
          has_blocks: hasBlocks || null,
          has_map: Boolean(resources.has_map),
          has_spreadsheet: Boolean(resources.has_spreadsheet),
          has_helpers: Boolean(resources.has_helpers),
        },
      });

      if (createError) throw createError;
      router.replace("/dashboard");
      router.refresh();
    } catch (cause) {
      const error = cause && typeof cause === "object" ? cause as { code?: unknown; message?: unknown } : null;
      const code = typeof error?.code === "string" ? error.code : null;
      const message = typeof error?.message === "string" ? error.message : null;

      console.error("No se pudo guardar el campo", { code, message });

      if (code === "PGRST202" || code === "42883") {
        setError("La base de datos todavía no tiene habilitado el guardado de campos. Hay que actualizar el SQL de GAMAC en Supabase.");
      } else if (code === "28000" || code === "PGRST301") {
        setError("Tu sesión venció. Cierra sesión, vuelve a entrar e inténtalo otra vez.");
      } else if (message) {
        setError(`No se pudo guardar el campo: ${message}`);
      } else {
        setError("No se pudo guardar el campo. Inténtalo de nuevo; si continúa, revisa la conexión con Supabase.");
      }
    } finally {
      setSaving(false);
    }
  }

  function toggleResource(id: string) {
    setResources((current) => ({ ...current, [id]: !current[id] }));
  }

  return (
    <main className="min-h-screen">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4 sm:px-8"><Brand /><ThemeToggle /></div>
      </header>
      <div className="mx-auto max-w-3xl px-5 py-8 sm:px-8 sm:py-12">
        <div className="mb-7">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-forest">Tu primer paso</p>
          <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">Cuéntanos de tu campo</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            El nombre y la ubicación son obligatorios. El resto de los datos puedes completarlos ahora o más adelante.
          </p>
        </div>

        <form className="space-y-6" onSubmit={submit}>
          <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div>
              <label className="mb-2 block text-sm font-semibold" htmlFor="field-name">¿Cómo se llama tu campo? <span className="font-normal text-muted-foreground">(obligatorio)</span></label>
              <input className="form-input" id="field-name" maxLength={80} minLength={2} onChange={(e) => setName(e.target.value)} placeholder="Ej.: El Manzano" required value={name} />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold" htmlFor="field-region">Región <span className="font-normal text-muted-foreground">(obligatorio)</span></label>
              <select
                className="form-input"
                id="field-region"
                onChange={(event) => {
                  setRegion(event.target.value as RegionId | "");
                  setCommune("");
                  setCommuneNotListed(false);
                }}
                required
                value={region}
              >
                <option value="">Selecciona tu región</option>
                {REGIONS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold" htmlFor={communeNotListed ? "field-commune-other" : "field-commune"}>Comuna <span className="font-normal text-muted-foreground">(obligatorio)</span></label>
              {communeNotListed ? (
                <div className="space-y-2">
                  <input className="form-input" id="field-commune-other" maxLength={100} onChange={(event) => setCommune(event.target.value)} placeholder="Escribe el nombre de tu comuna" required value={commune} />
                  <button className="text-sm font-medium text-forest underline-offset-4 hover:underline" onClick={() => { setCommuneNotListed(false); setCommune(""); }} type="button">Elegir de la lista</button>
                </div>
              ) : (
                <select
                  className="form-input"
                  disabled={!region}
                  id="field-commune"
                  onChange={(event) => {
                    if (event.target.value === "__other__") {
                      setCommune("");
                      setCommuneNotListed(true);
                    } else {
                      setCommune(event.target.value);
                    }
                  }}
                  required
                  value={commune}
                >
                  <option value="">{region ? "Selecciona tu comuna" : "Primero selecciona tu región"}</option>
                  {region ? COMMUNES_BY_REGION[region].map((option) => <option key={option} value={option}>{option}</option>) : null}
                  {region ? <option value="__other__">Mi comuna no aparece</option> : null}
                </select>
              )}
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold" htmlFor="field-crop">¿Qué cultivas? <span className="font-normal text-muted-foreground">(opcional)</span></label>
              <input className="form-input" id="field-crop" maxLength={100} onChange={(e) => setCrop(e.target.value)} placeholder="Ej.: hortalizas, manzanas, miel…" value={crop} />
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <fieldset>
              <legend className="text-sm font-semibold">¿Tienes tus cultivos separados por cuarteles? <span className="font-normal text-muted-foreground">(opcional)</span></legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {[{ id: "si", label: "Sí" }, { id: "no", label: "No" }, { id: "no-se", label: "No estoy seguro" }].map((option) => (
                  <label className={`cursor-pointer rounded-xl border px-4 py-2.5 text-sm font-medium ${hasBlocks === option.id ? "border-forest bg-forest/5 text-forest" : "border-border hover:bg-mist"}`} key={option.id}>
                    <input className="sr-only" checked={hasBlocks === option.id} name="has-blocks" onChange={() => setHasBlocks(option.id)} type="radio" value={option.id} />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-sm font-semibold">¿Qué tienes a mano? <span className="font-normal text-muted-foreground">(opcional; puedes marcar varias)</span></legend>
              <div className="mt-3 space-y-2">
                {RESOURCE_QUESTIONS.map((question) => (
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-2.5 text-sm hover:bg-mist" key={question.id}>
                    <input checked={Boolean(resources[question.id])} className="h-4 w-4 accent-[#1f6b4a]" onChange={() => toggleResource(question.id)} type="checkbox" />
                    {question.label}
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">No necesitas subir ni compartir nada para empezar.</p>
            </fieldset>
          </section>

          {error ? <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p> : null}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button className="w-full sm:w-auto" disabled={saving || name.trim().length < 2 || !region || !commune.trim()} type="submit">
              {saving ? "Guardando…" : "Guardar y empezar"}
            </Button>
            <button className="min-h-12 rounded-xl px-5 text-sm font-semibold text-muted-foreground hover:bg-mist hover:text-foreground" onClick={() => router.replace("/dashboard")} type="button">
              Lo haré después
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
