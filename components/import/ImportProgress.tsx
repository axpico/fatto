import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";

/** Plain mono status lines: one per stage, the current one marked. */
export function ImportProgress({
  stages,
  stageIndex,
  onCancel,
}: {
  stages: string[];
  stageIndex: number;
  onCancel: () => void;
}) {
  return (
    <>
      <ol role="status" aria-live="polite" className="data space-y-0.5">
        {stages.map((label, i) => {
          const state = i < stageIndex ? "ok" : i === stageIndex || (stageIndex < 0 && i === 0) ? "in corso" : "";
          return (
            <li key={label} className={`flex items-center gap-2 ${state ? "text-foreground" : "text-muted-foreground"}`}>
              <span className="flex w-4 justify-center text-hour-mark">
                {state === "ok" ? <Icon icon={Check} size="sm" /> : state ? <Spinner /> : null}
              </span>
              {String(i + 1).padStart(2, "0")} {label} {state && <span className="text-hour-mark">[{state}]</span>}
            </li>
          );
        })}
      </ol>
      <Button type="button" variant="secondary" className="w-full" onClick={onCancel}>
        Annulla
      </Button>
    </>
  );
}
