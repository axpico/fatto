import type { RefObject } from "react";
import { X, Mic, MicOff, ListOrdered, ShoppingBasket, HelpCircle } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import type { ModalHandle } from "@/components/ui/Modal";

// icon buttons sit on the hour block: ink on the slot colour, not the muted ghost grey
const bandButton =
  "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md text-hour-ink transition-colors hover:bg-hour-ink/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hour-ink";

// Mobile: title (wraps to 2 lines) + progress on the first row, 44px icon buttons on a second row.
// From sm up everything sits on one row.
export function CookHeader({
  title,
  progressLabel,
  hasIngredients,
  voiceSupported,
  listening,
  onToggleVoice,
  onExit,
  ingredientsModalRef,
  stepsModalRef,
  voiceHelpModalRef,
}: {
  title: string;
  progressLabel: string;
  hasIngredients: boolean;
  voiceSupported: boolean;
  listening: boolean;
  onToggleVoice: () => void;
  onExit: () => void;
  ingredientsModalRef: RefObject<ModalHandle | null>;
  stepsModalRef: RefObject<ModalHandle | null>;
  voiceHelpModalRef: RefObject<ModalHandle | null>;
}) {
  return (
    <header className="hour-block relative z-10 flex flex-wrap items-center justify-between gap-x-2 px-4 py-2 sm:flex-nowrap">
      <div className="flex min-w-0 basis-full flex-col sm:basis-auto">
        <span className="line-clamp-2 font-display text-2xl uppercase leading-none sm:text-3xl">{title}</span>
        <span id="step-progress-label" className="data mt-1">
          {progressLabel}
        </span>
      </div>
      <div className="flex w-full shrink-0 items-center justify-between gap-1 sm:w-auto sm:justify-end">
        {hasIngredients && (
          <button
            type="button"
            onClick={() => ingredientsModalRef.current?.open()}
            aria-label="Mostra ingredienti"
            className={bandButton}
          >
            <Icon icon={ShoppingBasket} size="lg" />
          </button>
        )}
        <button
          type="button"
          onClick={() => stepsModalRef.current?.open()}
          aria-label="Tutti i passaggi"
          className={bandButton}
        >
          <Icon icon={ListOrdered} size="lg" />
        </button>
        {voiceSupported && (
          <>
            <button
              type="button"
              onClick={onToggleVoice}
              aria-label={listening ? "Disattiva comandi vocali" : "Attiva comandi vocali"}
              aria-pressed={listening}
              className={`${bandButton} ${listening ? "bg-hour-ink text-hour-bg hover:bg-hour-ink" : ""}`}
            >
              {listening ? <Icon icon={Mic} size="lg" className="animate-pulse" /> : <Icon icon={MicOff} size="lg" />}
            </button>
            <button
              type="button"
              onClick={() => voiceHelpModalRef.current?.open()}
              aria-label="Comandi vocali disponibili"
              className={bandButton}
            >
              <Icon icon={HelpCircle} size="lg" />
            </button>
          </>
        )}
        <button type="button" onClick={onExit} aria-label="Chiudi modalità cottura" className={bandButton}>
          <Icon icon={X} size="lg" />
        </button>
      </div>
    </header>
  );
}
