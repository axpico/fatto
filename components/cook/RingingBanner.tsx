import { BellRing } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";

// finished timers keep beeping (and stay here) until acknowledged
export function RingingBanner({
  ringing,
  currentIndex,
  onAcknowledge,
  onGo,
}: {
  ringing: number[];
  currentIndex: number;
  onAcknowledge: (stepIndex: number) => void;
  onGo: (stepIndex: number) => void;
}) {
  if (ringing.length === 0) return null;
  return (
    <div className="relative z-10 space-y-2 px-4 pt-2" role="alert">
      {ringing.map((stepIndex) => (
        <div
          key={stepIndex}
          className="flex items-center gap-3 border-2 border-destructive bg-destructive px-4 py-3 text-primary-foreground"
        >
          <BellRing className="h-6 w-6 shrink-0 animate-pulse" aria-hidden="true" />
          <span className="flex-1 text-lg font-semibold">Timer passaggio {stepIndex + 1} terminato</span>
          {stepIndex !== currentIndex && (
            <button
              type="button"
              onClick={() => {
                onAcknowledge(stepIndex);
                onGo(stepIndex);
              }}
              className={buttonClasses("secondary", "lg")}
            >
              Vai
            </button>
          )}
          <button type="button" onClick={() => onAcknowledge(stepIndex)} className={buttonClasses("secondary", "lg")}>
            OK
          </button>
        </div>
      ))}
    </div>
  );
}
