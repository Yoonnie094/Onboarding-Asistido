"use server";

import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { BlockRecord } from "@/lib/onboarding/types";

export type BlockImportSource = {
  sourceType: "cartografia" | "planilla";
  fileName: string;
  rowCount: number;
  warningCount: number;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function saveFarmBlocks(input: {
  farmId: string;
  blocks: BlockRecord[];
  sources: BlockImportSource[];
}): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  await requireAuthenticatedUser();
  if (!UUID_RE.test(input.farmId)) return { ok: false, error: "El campo seleccionado no es válido." };
  if (!Array.isArray(input.blocks) || input.blocks.length === 0 || input.blocks.length > 5000) {
    return { ok: false, error: "No encontramos cuarteles válidos para guardar." };
  }
  if (input.blocks.some((block) => !block.code?.trim() || block.code.length > 100)) {
    return { ok: false, error: "Cada cuartel necesita un código válido." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("save_farm_blocks", {
      p_farm_id: input.farmId,
      p_blocks: input.blocks as unknown as import("@/lib/database.types").Json,
      p_sources: input.sources as unknown as import("@/lib/database.types").Json,
    });
    if (error) {
      if (error.code === "PGRST202" || error.code === "42883") {
        return { ok: false, error: "Falta aplicar la actualización de base de datos para cargar cuarteles." };
      }
      if (error.code === "42501" || error.code === "28000") {
        return { ok: false, error: "Tu cuenta no tiene permiso para actualizar los cuarteles de este campo." };
      }
      return { ok: false, error: "No pudimos guardar los cuarteles. Revisa tu conexión e inténtalo de nuevo." };
    }
    return { ok: true, count: typeof data === "number" ? data : input.blocks.length };
  } catch {
    return { ok: false, error: "No pudimos conectar con el campo. Inténtalo de nuevo." };
  }
}
