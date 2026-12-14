import type { RefObject } from "react";
import { Modal, type ModalHandle } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { VOICE_COMMANDS_HELP } from "@/lib/useVoiceControl";
import { RecipeStepsView } from "@/components/RecipeStepsView";
import type { Ingredient, Step } from "@/components/cook/types";

export function StepsSheet({
  modalRef,
  steps,
  index,
  onJump,
  recipeId,
  baseServings,
  ingredients,
}: {
  modalRef: RefObject<ModalHandle | null>;
  steps: Step[];
  index: number;
  onJump: (stepNumber: number) => void;
  recipeId: string;
  baseServings: number;
  ingredients: Ingredient[];
}) {
  return (
    <Modal ref={modalRef} variant="sheet" title="Tutti i passaggi">
      <RecipeStepsView
        recipeId={recipeId}
        baseServings={baseServings}
        ingredients={ingredients}
        listView={
          <ol className="space-y-1">
            {steps.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    onJump(i + 1);
                    modalRef.current?.close();
                  }}
                  className={`flex w-full items-start gap-3 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-surface-secondary ${i === index ? "bg-accent text-hour-ink" : ""}`}
                >
                  <span
                    className={`data flex h-7 w-7 shrink-0 items-center justify-center rounded-sm font-semibold ${
                      i === index
                        ? "bg-primary text-primary-foreground"
                        : i < index
                          ? "bg-surface-secondary text-foreground"
                          : "bg-surface-sunken text-muted-foreground"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-base">{s.instruction}</span>
                    {s.optional && (
                      <Badge variant="neutral" size="sm" className="mt-1">
                        facoltativo
                      </Badge>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        }
      />
    </Modal>
  );
}

export function VoiceHelpSheet({ modalRef }: { modalRef: RefObject<ModalHandle | null> }) {
  return (
    <Modal ref={modalRef} variant="sheet" title="Comandi vocali">
      <ul className="space-y-3">
        {VOICE_COMMANDS_HELP.map((c) => (
          <li
            key={c.phrase}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-border/60 pb-3 last:border-0 last:pb-0"
          >
            <span className="font-medium text-foreground">{c.phrase}</span>
            <span className="text-sm text-muted-foreground">{c.description}</span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
