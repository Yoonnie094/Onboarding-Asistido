"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { BlocksMap } from "@/components/map/blocks-map";
import { MappingReview } from "@/features/onboarding/data/mapping-review";
import { Button } from "@/components/ui/button";
import { parseCartographyFile, type CartographyParseResult } from "@/lib/onboarding/cartography";
import { suggestMapping } from "@/lib/onboarding/mapping";
import { parseSpreadsheetFile, SpreadsheetError } from "@/lib/onboarding/spreadsheet";
import { validateAndMerge, type ValidationResult } from "@/lib/onboarding/validation";
import type { CartographyDraft, SpreadsheetDraft, BlockRecord } from "@/lib/onboarding/types";
import type { Database } from "@/lib/database.types";
import { saveFarmBlocks, type BlockImportSource } from "@/features/field-book/block-import-action";

type FarmBlock = Pick<Database["public"]["Tables"]["blocks"]["Row"], "code" | "name" | "species" | "variety" | "rootstock" | "planting_year" | "density" | "area_ha" | "irrigation" | "geometry" | "source">;

function spreadsheetDraft(fileName: string, parsed: Awaited<ReturnType<typeof parseSpreadsheetFile>>): SpreadsheetDraft {
  const suggestion = suggestMapping(parsed.headers, parsed.rows);
  return {
    fileName,
    sheetName: parsed.sheetName,
    headers: parsed.headers,
    rawRows: parsed.rows,
    mapping: suggestion.mapping,
    autoDetected: suggestion.autoDetected,
    mappingConfirmed: false,
    skipped: false,
    uploadedAt: new Date().toISOString(),
  };
}

function toCartographyDraft(result: CartographyParseResult): CartographyDraft {
  return { ...result, skipped: false, uploadedAt: new Date().toISOString() };
}

function storedBlocks(incoming: BlockRecord[], existing: FarmBlock[]): BlockRecord[] {
  const byCode = new Map(existing.map((block) => [block.code.trim().toLocaleLowerCase("es"), block]));
  return incoming.map((block) => {
    const previous = byCode.get(block.code.trim().toLocaleLowerCase("es"));
    if (!previous) return block;
    return {
      ...block,
      name: block.name ?? previous.name,
      species: block.species ?? previous.species,
      variety: block.variety ?? previous.variety,
      rootstock: block.rootstock ?? previous.rootstock,
      plantingYear: block.plantingYear ?? previous.planting_year,
      density: block.density ?? previous.density,
      areaHa: block.areaHa ?? previous.area_ha,
      irrigation: block.irrigation ?? previous.irrigation,
      geometry: block.geometry ?? previous.geometry as BlockRecord["geometry"],
      source: block.source === "mapa" && previous.source !== "mapa" ? previous.source as BlockRecord["source"] : block.source,
    };
  });
}

export function BlockManager({ farmId, initialBlocks }: { farmId: string; initialBlocks: FarmBlock[] }) {
  const router = useRouter();
  const mapInput = useRef<HTMLInputElement>(null);
  const sheetInput = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [cartography, setCartography] = useState<CartographyDraft | null>(null);
  const [spreadsheet, setSpreadsheet] = useState<SpreadsheetDraft | null>(null);
  const [busy, setBusy] = useState<"map" | "sheet" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const result = useMemo<ValidationResult | null>(() => {
    if (!cartography && !spreadsheet) return null;
    return validateAndMerge({ spreadsheet, cartography, speciesDefault: null });
  }, [cartography, spreadsheet]);
  const blockingIssues = result?.issues.filter((issue) =>
    issue.severity === "error" && ["codigo_vacio", "codigo_duplicado", "anio_invalido", "densidad_invalida", "superficie_invalida"].includes(issue.kind),
  ) ?? [];
  const hasErrors = blockingIssues.length > 0;

  async function handleMap(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy("map"); setError(null); setNotice(null);
    try { setCartography(toCartographyDraft(await parseCartographyFile(file))); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos leer el mapa."); }
    finally { setBusy(null); }
  }

  async function handleSheet(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy("sheet"); setError(null); setNotice(null);
    try { setSpreadsheet(spreadsheetDraft(file.name, await parseSpreadsheetFile(file))); }
    catch (cause) { setError(cause instanceof SpreadsheetError ? cause.message : "No pudimos leer la planilla."); }
    finally { setBusy(null); }
  }

  async function save() {
    if (!result || !result.blocks.length || hasErrors) return;
    setBusy("save"); setError(null); setNotice(null);
    const sources: BlockImportSource[] = [];
    if (cartography) sources.push({ sourceType: "cartografia", fileName: cartography.fileName, rowCount: cartography.features.length, warningCount: cartography.warnings.length });
    if (spreadsheet) sources.push({ sourceType: "planilla", fileName: spreadsheet.fileName, rowCount: spreadsheet.rawRows.length, warningCount: result.issues.filter((issue) => issue.severity === "warning").length });
    const response = await saveFarmBlocks({ farmId, blocks: storedBlocks(result.blocks, initialBlocks), sources });
    if (response.ok) {
      setNotice(`Guardamos ${response.count} cuarteles en este campo.`);
      setCartography(null); setSpreadsheet(null); setExpanded(false); router.refresh();
    } else setError(response.error);
    setBusy(null);
  }

  return (
    <section className="mb-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-bold">Cuarteles del campo</h2>
          <p className="mt-1 text-sm text-muted-foreground">{initialBlocks.length ? `${initialBlocks.length} cuarteles cargados` : "Aún no hay cuarteles cargados."} Puedes subir un mapa, una planilla o ambos.</p>
        </div>
        <Button onClick={() => { setExpanded((open) => !open); setError(null); }} type="button" variant="secondary">
          {expanded ? "Cerrar carga" : "Subir cuarteles"}
        </Button>
      </div>

      {notice ? <p className="mt-4 rounded-xl border border-forest/20 bg-mist px-4 py-3 text-sm text-forest-dark" role="status">{notice}</p> : null}
      {expanded ? <div className="mt-5 space-y-5 border-t border-border pt-5">
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">Sube el mapa exportado desde Google Earth o QGIS y/o una planilla Excel o CSV con los datos de tus cuarteles. Revisaremos los códigos y uniremos la información antes de guardarla.</p>
        <p className="text-sm text-muted-foreground">Prueba con los <a className="font-semibold text-forest hover:underline" download href="/demo/cuarteles-ejemplo.kml">archivos KML</a>, <a className="font-semibold text-forest hover:underline" download href="/demo/cuarteles-ejemplo.geojson">GeoJSON</a> o <a className="font-semibold text-forest hover:underline" download href="/demo/cuarteles-ejemplo.xlsx">Excel de ejemplo</a>, o sube tus propios archivos.</p>
        <input accept=".kml,.geojson,.json,application/vnd.google-earth.kml+xml,application/geo+json,application/json" className="hidden" onChange={(event) => void handleMap(event)} ref={mapInput} type="file" />
        <input accept=".xlsx,.xlsm,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={(event) => void handleSheet(event)} ref={sheetInput} type="file" />
        <div className="grid gap-3 sm:grid-cols-2">
          <button className="rounded-xl border border-dashed border-border bg-background p-4 text-left transition hover:border-forest" disabled={busy !== null} onClick={() => mapInput.current?.click()} type="button">
            <span className="block font-semibold">{busy === "map" ? "Leyendo mapa…" : cartography ? `Mapa: ${cartography.fileName}` : "Subir mapa de cuarteles"}</span>
            <span className="mt-1 block text-xs text-muted-foreground">KML o GeoJSON · polígonos de cada cuartel</span>
          </button>
          <button className="rounded-xl border border-dashed border-border bg-background p-4 text-left transition hover:border-forest" disabled={busy !== null} onClick={() => sheetInput.current?.click()} type="button">
            <span className="block font-semibold">{busy === "sheet" ? "Leyendo planilla…" : spreadsheet ? `Planilla: ${spreadsheet.fileName}` : "Subir planilla de datos"}</span>
            <span className="mt-1 block text-xs text-muted-foreground">Excel o CSV · variedad, año, superficie y otros datos</span>
          </button>
        </div>

        {spreadsheet ? <MappingReview sheet={spreadsheet} onChangeMapping={(mapping) => setSpreadsheet((current) => current ? { ...current, mapping } : current)} onReplace={() => sheetInput.current?.click()} /> : null}
        {result ? <div className="space-y-4 rounded-xl bg-background p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">Revisión: {result.blocks.length} cuarteles encontrados</p>
            <p className="text-sm text-muted-foreground">{result.issues.filter((issue) => issue.severity === "warning").length} observaciones</p>
          </div>
          {result.issues.length ? <ul className="max-h-36 list-disc space-y-1 overflow-y-auto pl-5 text-sm text-muted-foreground">{result.issues.slice(0, 8).map((issue, index) => <li key={`${issue.kind}-${index}`}>{issue.message}</li>)}</ul> : null}
          {hasErrors ? <p className="text-sm font-medium text-red-800">Corrige los errores señalados en tu archivo antes de guardar.</p> : null}
          {!hasErrors && result.issues.some((issue) => issue.kind === "variedad_vacia") ? <p className="text-sm text-muted-foreground">La variedad puede quedar vacía y completarse más adelante.</p> : null}
          {result.entries.some((entry) => entry.block.geometry) ? <BlocksMap blocks={result.entries.filter((entry) => entry.block.geometry).map((entry) => ({ code: entry.block.code, label: entry.block.name, geometry: entry.block.geometry!, details: [entry.block.variety, entry.block.areaHa ? `${entry.block.areaHa} ha` : null].filter((value): value is string => Boolean(value)) }))} height={320} /> : null}
          <Button disabled={busy !== null || !result.blocks.length || hasErrors} onClick={() => void save()} type="button">{busy === "save" ? "Guardando…" : "Guardar cuarteles"}</Button>
        </div> : null}
        {error ? <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p> : null}
      </div> : null}
    </section>
  );
}
