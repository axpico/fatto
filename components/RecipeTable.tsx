"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatQuantity } from "@/components/ServingsAdjuster";
import { scaleQuantity } from "@/lib/scaling";
import { applyUnitPreference } from "@/lib/units";
import { useUnitPreference } from "@/lib/unitPreference";
import { useRecipeServings } from "@/lib/useRecipeServings";
import { useCheckedIngredients } from "@/lib/useCheckedIngredients";
import { useTableCompact } from "@/lib/recipeView";
import { layoutTable, type LayoutCell } from "@/lib/recipeTable/layout";
import type { RecipeTable as RecipeTableData } from "@/lib/recipeTable/schema";
import type { Ingredient } from "@/components/cook/types";

type TableResponse =
  | { status: "ok"; table: RecipeTableData; source: "ai" | "auto" }
  | { status: "unavailable"; reason: string };

const NON_DISPONIBILE = "Questa ricetta non si presta alla tabella";
const UNAVAILABLE: TableResponse = { status: "unavailable", reason: NON_DISPONIBILE };

// spunta legata al testo della cella, non al suo id ("c3"): una tabella rigenerata riusa gli id
// per celle diverse, mentre un testo cambiato semplicemente perde la spunta
const cellCheckId = (text: string) => `cella:${text}`;

// richieste in corso per ricetta: due montaggi ravvicinati (StrictMode in sviluppo, stampa e
// cottura aperte insieme) condividono la stessa chiamata invece di farne partire due all'AI
const inFlight = new Map<string, Promise<TableResponse>>();

function loadTable(recipeId: string): Promise<TableResponse> {
  let request = inFlight.get(recipeId);
  if (!request) {
    request = fetch(`/api/recipes/${recipeId}/table`)
      .then((res) => (res.ok ? (res.json() as Promise<TableResponse>) : UNAVAILABLE))
      .catch(() => UNAVAILABLE)
      .finally(() => inFlight.delete(recipeId));
    inFlight.set(recipeId, request);
  }
  return request;
}

/**
 * Ricetta in tabella (stile Cooking for Engineers): ingredienti a sinistra, ogni passaggio una cella
 * che copre ciò che combina. Le quantità vengono dal DB, quindi seguono porzioni e unità scelte.
 * variant "print": niente scroll/sticky/pulsanti; se la tabella non è disponibile mostra `listFallback`.
 */
export function RecipeTable({
  recipeId,
  baseServings,
  ingredients,
  variant = "screen",
  onBack,
  listFallback,
}: {
  recipeId: string;
  baseServings: number;
  ingredients: Ingredient[];
  variant?: "screen" | "print";
  onBack?: () => void;
  listFallback?: ReactNode;
}) {
  const [data, setData] = useState<TableResponse | null>(null);
  const [servings] = useRecipeServings(recipeId, baseServings);
  const [useMetric] = useUnitPreference();
  const [checked, toggleChecked] = useCheckedIngredients(recipeId);
  const [compact, setCompact] = useTableCompact();
  const print = variant === "print";

  useEffect(() => {
    let cancelled = false;
    loadTable(recipeId).then((d) => {
      if (!cancelled) setData(d);
    });
    return () => {
      cancelled = true;
    };
  }, [recipeId]);

  const layout = useMemo(
    () => (data?.status === "ok" ? layoutTable(data.table, { compact }) : null),
    [data, compact],
  );

  if (!data) {
    return (
      <div aria-busy="true" aria-label="Caricamento tabella" className="space-y-2">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (!layout) {
    if (print && listFallback) return <>{listFallback}</>;
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-surface-secondary px-4 py-3 text-sm">
        <span className="text-muted-foreground">{NON_DISPONIBILE}</span>
        {onBack && (
          <Button variant="secondary" size="sm" onClick={onBack}>
            Torna alla lista
          </Button>
        )}
      </div>
    );
  }

  function ingredientLine(index: number) {
    const ing = ingredients[index];
    if (!ing) return null;
    const scaled = scaleQuantity(ing.quantity, baseServings, servings);
    const display = scaled !== null ? applyUnitPreference(scaled, ing.unit, useMetric, ing.name) : null;
    const content = (
      <>
        {display !== null && (
          <span className="data font-medium">
            {formatQuantity(display.quantity)} {display.unit ?? ""}{" "}
          </span>
        )}
        <span className="strike" data-checked={!print && checked.has(ing.id)}>
          {ing.name}
        </span>
        {ing.optional && (
          <Badge variant="neutral" size="sm" className="ml-1.5">
            facoltativo
          </Badge>
        )}
      </>
    );
    if (print) return <span key={ing.id} className="block">{content}</span>;
    return (
      <button
        key={ing.id}
        type="button"
        aria-pressed={checked.has(ing.id)}
        onClick={() => toggleChecked(ing.id)}
        className="block w-full rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {content}
      </button>
    );
  }

  function renderCell(cell: LayoutCell, key: number, groupStart: boolean) {
    // bordi separati (non collapse): ogni cella disegna i suoi, così restano attaccati alla colonna sticky
    const border = `border-r border-b border-border ${groupStart ? "border-t-2 border-t-border-strong" : ""}`;
    if (cell.kind === "gap") {
      return <td key={key} rowSpan={cell.rowSpan} colSpan={cell.colSpan} className={border} />;
    }
    if (cell.kind === "ingredients") {
      return (
        <td
          key={key}
          className={`${border} space-y-1 border-l bg-surface px-2 py-1.5 align-middle ${print ? "" : "sticky left-0 z-10"}`}
        >
          {cell.ingredientIndexes.map(ingredientLine)}
        </td>
      );
    }
    const id = cellCheckId(cell.text);
    return (
      <td key={key} rowSpan={cell.rowSpan} className={`${border} bg-surface-secondary px-2 py-1.5 align-middle`}>
        {print ? (
          cell.text
        ) : (
          <button
            type="button"
            aria-pressed={checked.has(id)}
            onClick={() => toggleChecked(id)}
            className="w-full rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="strike" data-checked={checked.has(id)}>
              {cell.text}
            </span>
          </button>
        )}
      </td>
    );
  }

  const table = (
    <table
      // leading-5 (20px, non leading-snug): righe ad altezza intera, altrimenti Chromium perde i
      // bordi orizzontali della colonna sticky mentre la tabella scorre
      className="w-full table-fixed border-separate border-spacing-0 border-t border-border text-sm leading-5 break-words hyphens-auto break-inside-avoid print:min-w-0!"
      style={{ minWidth: `${9 + layout.header.length * 8}rem` }}
    >
      <caption className="sr-only">
        Ricetta in tabella: ingredienti a sinistra, ogni passaggio combina le righe che copre, da sinistra a destra
      </caption>
      <colgroup>
        {/* 36% della tabella, ma mai più di 36vw: su telefono la tabella scorre e la colonna fissa
            non deve coprire lo schermo; le fasi si dividono il resto */}
        <col style={{ width: print ? "36%" : "min(36%, 36vw)" }} />
        {layout.header.map((_, i) => (
          <col key={i} />
        ))}
      </colgroup>
      <thead>
        <tr>
          <th
            scope="col"
            className={`border-r border-b border-l border-border bg-surface px-2 py-1.5 text-left font-semibold ${print ? "" : "sticky left-0 z-10"}`}
          >
            Ingredienti
          </th>
          {layout.header.map((phase, i) => (
            <th key={i} scope="col" className="border-r border-b border-border px-2 py-1.5 text-left font-semibold">
              {phase.label}
              {phase.minutes != null && <span className="data font-normal text-muted-foreground"> · {phase.minutes} min</span>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {layout.rows.map((row, r) => (
          <tr key={r}>{row.cells.map((cell, c) => renderCell(cell, c, row.groupStart))}</tr>
        ))}
      </tbody>
    </table>
  );

  // stampa: a schermo (anteprima su telefono) scorre come la tabella normale, su carta sta nella pagina
  if (print) return <div className="overflow-x-auto print:overflow-visible">{table}</div>;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">
          {data.status === "ok" && data.source === "auto" ? "Tabella automatica, approssimativa" : "Tocca una cella per spuntarla"}
        </span>
        <Button variant={compact ? "secondary" : "ghost"} size="sm" aria-pressed={compact} onClick={() => setCompact(!compact)}>
          Raggruppa ingredienti
        </Button>
      </div>
      <div className="overflow-x-auto">{table}</div>
    </div>
  );
}
