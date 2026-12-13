import { StarRating } from "@/components/ui/StarRating";
import { buttonClasses } from "@/components/ui/Button";

export function CookDone({
  cookLogId,
  marking,
  rating,
  logSaved,
  onMarkCooked,
  onRate,
  onNotesChange,
  onNotesBlur,
  onExit,
}: {
  cookLogId: string | null;
  marking: boolean;
  rating: number | null;
  logSaved: boolean;
  onMarkCooked: () => void;
  onRate: (n: number) => void;
  onNotesChange: (notes: string) => void;
  onNotesBlur: (notes: string) => void;
  onExit: () => void;
}) {
  return (
    <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-8 overflow-y-auto px-6 py-6 text-center">
      <p className="page-title">Ricetta completata!</p>
      {cookLogId ? (
        <div className="flex w-full max-w-sm flex-col items-center gap-4">
          <StarRating value={rating} onChange={onRate} />
          <p aria-live="polite" className="h-4 text-xs text-muted-foreground">
            {logSaved ? "Salvato" : ""}
          </p>
          <textarea
            placeholder="Note (opzionale)"
            aria-label="Note"
            onChange={(e) => onNotesChange(e.target.value)}
            onBlur={(e) => onNotesBlur(e.target.value)}
            rows={2}
            className="w-full rounded-md border border-border bg-surface p-3 text-base text-foreground"
          />
          <button type="button" onClick={onExit} className={buttonClasses("secondary", "lg", "min-h-16 w-full text-xl")}>
            Torna alla ricetta
          </button>
        </div>
      ) : (
        <div className="flex w-full max-w-sm flex-col gap-3">
          <button
            type="button"
            onClick={onMarkCooked}
            disabled={marking}
            className={buttonClasses("primary", "lg", "min-h-16 text-xl")}
          >
            Segna come cucinata
          </button>
          <button type="button" onClick={onExit} className={buttonClasses("secondary", "lg", "min-h-16 text-xl")}>
            Torna alla ricetta
          </button>
        </div>
      )}
    </div>
  );
}
