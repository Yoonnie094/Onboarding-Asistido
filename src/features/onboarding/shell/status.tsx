"use client";

export type SaveStatus =
  | { kind: "idle"; savedAt: string | null }
  | { kind: "pending"; savedAt: string | null }
  | { kind: "saving"; savedAt: string | null }
  | { kind: "saved"; savedAt: string }
  | { kind: "offline"; savedAt: string | null }
  | { kind: "error"; savedAt: string | null; message: string };

function ago(savedAt: string | null, nowMs: number): string {
  if (!savedAt) return "";
  const diff = Math.max(0, Math.round((nowMs - Date.parse(savedAt)) / 1000));
  if (diff < 5) return "hace un momento";
  if (diff < 60) return `hace ${diff}s`;
  const minutes = Math.floor(diff / 60);
  return minutes < 60 ? `hace ${minutes} min` : `hace ${Math.floor(minutes / 60)} h`;
}

export function AutosaveIndicator({ status, nowMs }: { status: SaveStatus; nowMs: number }) {
  let dot = "bg-forest";
  let text: string;
  let tone = "text-muted-foreground";

  switch (status.kind) {
    case "pending":
    case "saving":
      dot = "bg-forest animate-pulse";
      text = "Guardando…";
      break;
    case "saved":
      text = `Guardado ✓ ${ago(status.savedAt, nowMs)}`;
      break;
    case "offline":
      dot = "bg-amber-500 animate-pulse";
      text = "Sin conexión — reintentando";
      tone = "text-amber-800";
      break;
    case "error":
      dot = "bg-red-600 animate-pulse";
      text = "No se pudo guardar — reintentando";
      tone = "text-red-700";
      break;
    default:
      text = "Guardado automático activado";
  }

  return (
    <p
      aria-live="polite"
      className={`inline-flex items-center gap-2 text-xs font-semibold ${tone}`}
      title={status.kind === "error" ? status.message : undefined}
    >
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dot}`} />
      {text}
    </p>
  );
}
