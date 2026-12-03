"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function DemoFarmButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function createDemo() {
    setError(null);
    setPending(true);
    void (async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data, error: rpcError } = await supabase.rpc("create_demo_farm");
        if (rpcError || !data) {
          setError(rpcError?.code === "PGRST202" || rpcError?.code === "42883"
            ? "Falta habilitar el demo en Supabase. Aplica la última migración de GAMAC."
            : "No pudimos crear el ejemplo. Revisa tu sesión e inténtalo otra vez.");
          return;
        }
        router.push(`/dashboard/${data}/cuaderno`);
        router.refresh();
      } catch {
        setError("No pudimos conectar con Supabase. Inténtalo nuevamente.");
      } finally {
        setPending(false);
      }
    })();
  }

  return <div className="flex flex-col items-center gap-2">
    <button className="min-h-11 w-full rounded-xl border border-border px-5 text-sm font-semibold hover:bg-mist disabled:opacity-60 sm:w-auto" disabled={pending} onClick={createDemo} type="button">
      {pending ? "Preparando tu ejemplo…" : "Probar GAMAC con un campo de ejemplo"}
    </button>
    {error ? <p className="max-w-sm text-center text-xs text-red-700" role="alert">{error}</p> : null}
  </div>;
}
