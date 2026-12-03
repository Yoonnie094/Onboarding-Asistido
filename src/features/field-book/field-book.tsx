"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/database.types";
import { BlockManager } from "@/features/field-book/block-manager";
import { SamplerManager, type ExistingSampler } from "@/features/field-book/sampler-manager";

type Entry = Database["public"]["Tables"]["field_entries"]["Row"];
type CachedEntry = Entry & { syncState: "pending" | "synced" };
type EntryType = Entry["record_type"];

const TYPES: Array<{ id: EntryType; label: string }> = [
  { id: "labor", label: "Labor" },
  { id: "observation", label: "Observación" },
  { id: "irrigation", label: "Riego" },
  { id: "harvest", label: "Cosecha" },
  { id: "application", label: "Aplicación" },
  { id: "other", label: "Otro" },
];

function todayLocal() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
}

function cacheKey(userId: string, farmId: string) {
  return `gamac:cuaderno:${userId}:${farmId}`;
}

function sortEntries(entries: CachedEntry[]) {
  return [...entries].sort((a, b) => b.recorded_on.localeCompare(a.recorded_on) || b.created_at.localeCompare(a.created_at));
}

function readCache(key: string): CachedEntry[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value as CachedEntry[] : [];
  } catch {
    return [];
  }
}

function writeCache(key: string, entries: CachedEntry[]) {
  try {
    localStorage.setItem(key, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

function csvCell(value: string | number | null) {
  const text = value === null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function exportCsv(entries: CachedEntry[], farmName: string) {
  const rows = [
    ["Fecha", "Tipo", "Cuartel", "Apunte", "Cantidad", "Unidad"],
    ...entries.map((entry) => [
      entry.recorded_on,
      TYPES.find((type) => type.id === entry.record_type)?.label ?? entry.record_type,
      entry.block_label,
      entry.note,
      entry.quantity,
      entry.measure_unit,
    ]),
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(";")).join("\r\n")}`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `GAMAC-${farmName.trim().replace(/[^\p{L}\p{N}-]+/gu, "-") || "campo"}-cuaderno.csv`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function FieldBook({
  farmId,
  farmName,
  userId,
  initialEntries,
  initialBlocks,
  initialSamplers,
}: {
  farmId: string;
  farmName: string;
  userId: string;
  initialEntries: Entry[];
  initialBlocks: Pick<Database["public"]["Tables"]["blocks"]["Row"], "code" | "name" | "species" | "variety" | "rootstock" | "planting_year" | "density" | "area_ha" | "irrigation" | "geometry" | "source">[];
  initialSamplers: ExistingSampler[];
}) {
  const key = cacheKey(userId, farmId);
  const [entries, setEntries] = useState<CachedEntry[]>(initialEntries.map((entry) => ({ ...entry, syncState: "synced" })));
  const [recordType, setRecordType] = useState<EntryType>("labor");
  const [recordedOn, setRecordedOn] = useState(todayLocal);
  const [note, setNote] = useState("");
  const [blockLabel, setBlockLabel] = useState("");
  const [quantity, setQuantity] = useState("");
  const [measureUnit, setMeasureUnit] = useState("");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [connection, setConnection] = useState<"online" | "offline" | "syncing" | "pending">("online");
  const syncLock = useRef(false);

  const syncPending = useCallback(async () => {
    if (syncLock.current || !navigator.onLine) return;
    syncLock.current = true;
    setConnection("syncing");
    try {
      const client = createSupabaseBrowserClient();
      const pending = readCache(key).filter((entry) => entry.syncState === "pending");
      for (const entry of pending) {
        const { error } = await client.from("field_entries").upsert({
          id: entry.id,
          farm_id: entry.farm_id,
          created_by: entry.created_by,
          record_type: entry.record_type,
          note: entry.note,
          block_label: entry.block_label,
          quantity: entry.quantity,
          measure_unit: entry.measure_unit,
          recorded_on: entry.recorded_on,
          created_at: entry.created_at,
          updated_at: entry.updated_at,
        }, { onConflict: "id" });
        if (error) continue;
        const next = readCache(key).map((cached) => cached.id === entry.id ? { ...cached, syncState: "synced" as const } : cached);
        writeCache(key, next);
        setEntries(sortEntries(next));
      }
      const stillPending = readCache(key).some((entry) => entry.syncState === "pending");
      setConnection(stillPending ? "pending" : "online");
    } catch {
      setConnection("pending");
    } finally {
      syncLock.current = false;
    }
  }, [key]);

  useEffect(() => {
    let cancelled = false;
    const updateNetworkStatus = () => setConnection(navigator.onLine ? "online" : "offline");
    const hydrateLocalEntries = () => {
      const localEntries = readCache(key);
      const localById = new Map(localEntries.map((entry) => [entry.id, entry]));
      const merged = new Map<string, CachedEntry>();
      for (const entry of initialEntries) {
        const cached = localById.get(entry.id);
        merged.set(entry.id, { ...entry, syncState: cached?.syncState ?? "synced" });
        localById.delete(entry.id);
      }
      for (const entry of localById.values()) merged.set(entry.id, entry);
      const all = sortEntries([...merged.values()]);
      if (cancelled) return;
      setEntries(all);
      writeCache(key, all);
      updateNetworkStatus();
      if (navigator.onLine && all.some((entry) => entry.syncState === "pending")) void syncPending();
    };
    const hydrationTimer = window.setTimeout(hydrateLocalEntries, 0);
    window.addEventListener("online", syncPending);
    window.addEventListener("offline", updateNetworkStatus);
    return () => {
      cancelled = true;
      window.clearTimeout(hydrationTimer);
      window.removeEventListener("online", syncPending);
      window.removeEventListener("offline", updateNetworkStatus);
    };
  }, [initialEntries, key, syncPending]);

  const pendingCount = entries.filter((entry) => entry.syncState === "pending").length;
  const visibleEntries = useMemo(() => entries.filter((entry) => {
    const typeMatch = filter === "all" || entry.record_type === filter;
    const query = search.trim().toLocaleLowerCase("es");
    const textMatch = !query || [entry.note, entry.block_label ?? "", entry.measure_unit ?? ""].some((value) => value.toLocaleLowerCase("es").includes(query));
    return typeMatch && textMatch;
  }), [entries, filter, search]);

  async function addEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    const now = new Date().toISOString();
    const entry: CachedEntry = {
      id: crypto.randomUUID(),
      farm_id: farmId,
      created_by: userId,
      record_type: recordType,
      note: note.trim(),
      block_label: blockLabel.trim() || null,
      quantity: quantity ? Number(quantity.replace(",", ".")) : null,
      measure_unit: quantity ? measureUnit.trim() || null : null,
      recorded_on: recordedOn,
      created_at: now,
      updated_at: now,
      syncState: "pending",
    };
    const next = sortEntries([entry, ...entries]);
    const cached = writeCache(key, next);
    if (!cached) {
      setMessage("El navegador no pudo guardar el apunte en este teléfono. Revisa el espacio disponible e inténtalo otra vez.");
      setSaving(false);
      return;
    }
    setEntries(next);
    setNote("");
    setBlockLabel("");
    setQuantity("");
    setMeasureUnit("");
    setSaving(false);
    setMessage(navigator.onLine ? "Apunte guardado." : "Apunte guardado en este teléfono; se enviará al recuperar la conexión.");
    if (navigator.onLine) void syncPending();
  }

  const statusText = connection === "offline"
    ? "Sin conexión · los nuevos apuntes quedan guardados en este teléfono"
    : connection === "syncing"
      ? "Sincronizando apuntes…"
      : pendingCount > 0 || connection === "pending"
        ? `${pendingCount || "Algunos"} apuntes pendientes de sincronizar`
        : "Tus apuntes están sincronizados";

  return (
    <div className="space-y-6">
      <BlockManager farmId={farmId} initialBlocks={initialBlocks} />
      <SamplerManager blockCodes={initialBlocks.map((block) => block.code)} farmId={farmId} samplers={initialSamplers} />

      <section aria-live="polite" className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${connection === "offline" || pendingCount > 0 ? "border-amber-300 bg-amber-50 text-amber-950" : "border-forest/20 bg-forest/5 text-forest-dark"}`}>
        <span>{statusText}</span>
        {pendingCount > 0 && connection !== "offline" ? (
          <button className="font-semibold underline underline-offset-2" onClick={() => void syncPending()} type="button">Reintentar envío</button>
        ) : null}
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <h2 className="font-serif text-xl font-bold">Anota algo de hoy</h2>
        <p className="mt-1 text-sm text-muted-foreground">Solo la fecha, qué pasó y una nota. El cuartel y la cantidad son opcionales.</p>
        <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={addEntry}>
          <div>
            <label className="mb-2 block text-sm font-semibold" htmlFor="entry-type">¿Qué quieres anotar?</label>
            <select className="form-input" id="entry-type" onChange={(e) => setRecordType(e.target.value as EntryType)} value={recordType}>
              {TYPES.map((type) => <option key={type.id} value={type.id}>{type.label}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold" htmlFor="entry-date">Fecha</label>
            <input className="form-input" id="entry-date" onChange={(e) => setRecordedOn(e.target.value)} required type="date" value={recordedOn} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-2 block text-sm font-semibold" htmlFor="entry-note">Cuéntanos brevemente</label>
            <textarea className="form-input min-h-24 resize-y" id="entry-note" maxLength={2000} onChange={(e) => setNote(e.target.value)} placeholder="Ej.: Regué los tomates por la mañana" required value={note} />
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold" htmlFor="entry-block">Cuartel o sector <span className="font-normal text-muted-foreground">(opcional)</span></label>
            <input className="form-input" id="entry-block" maxLength={100} onChange={(e) => setBlockLabel(e.target.value)} placeholder="Ej.: Invernadero 1" value={blockLabel} />
          </div>
          <div className="grid grid-cols-[1fr_1fr] gap-2">
            <div>
              <label className="mb-2 block text-sm font-semibold" htmlFor="entry-quantity">Cantidad <span className="font-normal text-muted-foreground">(opcional)</span></label>
              <input className="form-input" id="entry-quantity" min="0" onChange={(e) => setQuantity(e.target.value)} placeholder="Ej.: 20" step="any" type="number" value={quantity} />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold" htmlFor="entry-unit">Unidad</label>
              <input className="form-input" id="entry-unit" disabled={!quantity} maxLength={30} onChange={(e) => setMeasureUnit(e.target.value)} placeholder="kg, horas…" value={measureUnit} />
            </div>
          </div>
          {message ? <p className="text-sm text-muted-foreground sm:col-span-2" role="status">{message}</p> : null}
          <div className="sm:col-span-2">
            <Button className="w-full sm:w-auto" disabled={saving || !note.trim() || Number(quantity) < 0} type="submit">Guardar apunte</Button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-xl font-bold">Mis apuntes</h2>
            <p className="mt-1 text-sm text-muted-foreground">{entries.length} {entries.length === 1 ? "apunte guardado" : "apuntes guardados"}</p>
          </div>
          <button className="min-h-10 rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-mist disabled:opacity-50" disabled={!entries.length} onClick={() => exportCsv(entries, farmName)} type="button">
            Descargar mis apuntes
          </button>
        </div>

        {entries.length ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_210px]">
            <input aria-label="Buscar en mis apuntes" className="form-input" onChange={(e) => setSearch(e.target.value)} placeholder="Buscar una nota o sector" value={search} />
            <select aria-label="Filtrar por tipo" className="form-input" onChange={(e) => setFilter(e.target.value)} value={filter}>
              <option value="all">Todos los tipos</option>
              {TYPES.map((type) => <option key={type.id} value={type.id}>{type.label}</option>)}
            </select>
          </div>
        ) : null}

        {visibleEntries.length ? (
          <ul className="mt-4 divide-y divide-border">
            {visibleEntries.map((entry) => (
              <li className="py-4 first:pt-0" key={entry.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-mist px-2.5 py-1 text-xs font-semibold text-forest">{TYPES.find((type) => type.id === entry.record_type)?.label}</span>
                  <time className="text-xs text-muted-foreground" dateTime={entry.recorded_on}>{new Date(`${entry.recorded_on}T12:00:00`).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" })}</time>
                  {entry.block_label ? <span className="text-xs text-muted-foreground">· {entry.block_label}</span> : null}
                  {entry.syncState === "pending" ? <span className="text-xs font-semibold text-amber-800">· Pendiente de enviar</span> : null}
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{entry.note}</p>
                {entry.quantity !== null ? <p className="mt-1 text-xs text-muted-foreground">{entry.quantity} {entry.measure_unit ?? ""}</p> : null}
              </li>
            ))}
          </ul>
        ) : entries.length ? (
          <p className="mt-5 rounded-xl bg-mist p-4 text-sm text-muted-foreground">No encontramos apuntes con esos filtros.</p>
        ) : (
          <p className="mt-5 rounded-xl bg-mist p-4 text-sm text-muted-foreground">Todavía no hay apuntes. Cuando registres una labor u observación, aparecerá aquí.</p>
        )}
      </section>
    </div>
  );
}
