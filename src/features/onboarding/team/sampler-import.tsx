"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { parseSpreadsheetFile, SpreadsheetError } from "@/lib/onboarding/spreadsheet";
import type { TeamInvite } from "@/lib/onboarding/types";

type ParsedInvite = TeamInvite & { warning?: string };

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[\s_-]+/g, "");
}

function header(headers: string[], aliases: string[]) {
  return headers.find((item) => aliases.includes(normalize(item)));
}

export function SamplerImport({ team, blockCodes, onImport }: { team: TeamInvite[]; blockCodes: string[]; onImport: (invites: TeamInvite[]) => void | Promise<void> }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ParsedInvite[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function load(file: File) {
    setReading(true); setError(null); setRows(null);
    try {
      const sheet = await parseSpreadsheetFile(file);
      const nameKey = header(sheet.headers, ["nombre", "nombres", "name", "fullname"]);
      const emailKey = header(sheet.headers, ["correo", "email", "mail", "correoelectronico"]);
      const blocksKey = header(sheet.headers, ["cuarteles", "blocks", "asignacion", "asignaciones"]);
      if (!emailKey) throw new Error("No encontramos una columna de correo. Usa los encabezados ‘nombre’, ‘correo’ y ‘cuarteles’ del ejemplo.");
      const known = new Set(blockCodes.map((code) => code.toLocaleLowerCase("es")));
      const existing = new Set(team.map((member) => member.email.toLocaleLowerCase("es")));
      const seen = new Set<string>();
      const parsed = sheet.rows.map((row, index): ParsedInvite | null => {
        const email = (row[emailKey] ?? "").trim().toLowerCase();
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
        const codes = blocksKey ? (row[blocksKey] ?? "").split(/[;,|]/).map((code) => code.trim()).filter(Boolean) : [];
        const missing = codes.filter((code) => !known.has(code.toLocaleLowerCase("es")));
        const warning = existing.has(email) || seen.has(email)
          ? "Este correo ya está en el equipo y se omitirá."
          : missing.length ? `No encontramos estos cuarteles: ${missing.join(", ")}.` : undefined;
        seen.add(email);
        return { fullName: (nameKey ? row[nameKey] : "")?.trim() || `Muestreador ${index + 1}`, email, role: "muestreador", blockCodes: codes.filter((code) => known.has(code.toLocaleLowerCase("es"))), warning };
      }).filter((row): row is ParsedInvite => row !== null);
      if (!parsed.length) throw new Error("No encontramos correos válidos en las filas del archivo.");
      setRows(parsed);
    } catch (cause) {
      setError(cause instanceof SpreadsheetError || cause instanceof Error ? cause.message : "No pudimos leer el archivo.");
    } finally { setReading(false); }
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = "";
    if (file) void load(file);
  }

  async function loadExample() {
    setReading(true); setError(null);
    try {
      const response = await fetch("/demo/muestreadores-ejemplo.xlsx");
      if (!response.ok) throw new Error("No encontramos el archivo de ejemplo.");
      await load(new File([await response.blob()], "muestreadores-ejemplo.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos cargar el ejemplo."); setReading(false); }
  }

  const importable = (rows ?? []).filter((row) => !row.warning?.startsWith("Este correo ya"));
  return <section className="rounded-2xl border border-border bg-background p-4 sm:p-5">
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div><h3 className="font-semibold">¿Tienes una lista de muestreadores?</h3><p className="mt-1 text-sm text-muted-foreground">Carga un Excel o CSV y revisa la lista antes de agregarla.</p></div>
      <div className="flex flex-wrap gap-2">
        <input accept=".xlsx,.xlsm,.xls,.csv,text/csv" className="hidden" onChange={handleFile} ref={inputRef} type="file" />
        <button className="min-h-10 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-mist disabled:opacity-60" disabled={reading || saving} onClick={() => inputRef.current?.click()} type="button">{reading ? "Leyendo…" : "Elegir archivo"}</button>
        <button className="min-h-10 rounded-lg bg-mist px-3 text-sm font-semibold text-forest hover:bg-forest/10 disabled:opacity-60" disabled={reading || saving} onClick={() => void loadExample()} type="button">Probar lista de ejemplo</button>
      </div>
    </div>
    <p className="mt-2 text-xs text-muted-foreground">También puedes <a className="font-semibold text-forest hover:underline" download href="/demo/muestreadores-ejemplo.csv">descargar el CSV</a> o el <a className="font-semibold text-forest hover:underline" download href="/demo/muestreadores-ejemplo.xlsx">Excel de ejemplo</a>. Encabezados: nombre, correo y cuarteles.</p>
    {error ? <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p> : null}
    {rows ? <div className="mt-4 space-y-3">
      <p className="text-sm font-semibold">Revisión: {rows.length} personas encontradas, {importable.length} para agregar.</p>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {rows.map((row) => <li className="flex flex-wrap justify-between gap-2 p-3 text-sm" key={row.email}><span><strong>{row.fullName}</strong><span className="ml-2 text-muted-foreground">{row.email}</span><span className="mt-1 block text-xs text-muted-foreground">Cuarteles: {row.blockCodes.length ? row.blockCodes.join(", ") : "por asignar"}</span></span>{row.warning ? <span className="max-w-xs text-xs text-amber-800">{row.warning}</span> : null}</li>)}
      </ul>
      <button className="min-h-10 rounded-lg bg-forest px-4 text-sm font-semibold text-white hover:bg-forest-dark disabled:opacity-50" disabled={!importable.length || saving} onClick={() => { setSaving(true); setError(null); void Promise.resolve(onImport(importable.map((row) => ({ fullName: row.fullName, email: row.email, role: row.role, blockCodes: row.blockCodes })))).then(() => setRows(null)).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "No pudimos guardar la lista.")).finally(() => setSaving(false)); }} type="button">{saving ? "Guardando…" : `Agregar ${importable.length} ${importable.length === 1 ? "persona" : "personas"}`}</button>
    </div> : null}
  </section>;
}
