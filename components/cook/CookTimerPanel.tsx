import { BellRing, Pause, Play, Square, Timer } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { buttonClasses } from "@/components/ui/Button";
import { formatClock } from "@/components/cook/types";

// Timer of the current step. Running: big mono digits on the hour block. Finished: the whole
// block flips to the destructive ground with a bell and a label, so it reads from across the
// kitchen without relying on colour alone.
export function CookTimerPanel({
  timerMinutes,
  remaining,
  paused,
  finished,
  onStart,
  onTogglePause,
  onCancel,
}: {
  timerMinutes: number;
  remaining: number | null;
  paused: boolean;
  finished: boolean;
  onStart: () => void;
  onTogglePause: () => void;
  onCancel: () => void;
}) {
  if (remaining === null) {
    return (
      <button
        type="button"
        onClick={onStart}
        className={buttonClasses("primary", "lg", "min-h-16 w-full max-w-md text-xl")}
      >
        <Icon icon={Timer} size="lg" /> Avvia timer {timerMinutes} min
      </button>
    );
  }
  return (
    <div
      className={`flex w-full max-w-md flex-col items-center gap-3 border-2 px-4 py-4 ${
        finished ? "border-destructive bg-destructive text-primary-foreground" : "hour-block border-hour-mark"
      }`}
    >
      {finished && (
        <p className="flex items-center gap-2 font-display text-2xl uppercase tracking-wide">
          <Icon icon={BellRing} size="lg" className="animate-pulse" /> Timer terminato
        </p>
      )}
      <div className="flex items-center gap-3">
        {!finished && <Icon icon={Timer} size="xl" />}
        <span className={`font-mono text-6xl font-bold tabular-nums sm:text-7xl ${paused ? "opacity-60" : ""}`}>
          {formatClock(remaining)}
        </span>
      </div>
      {paused && <span className="data uppercase tracking-wide">In pausa</span>}
      <div className="flex gap-2">
        {!finished && (
          <button
            type="button"
            onClick={onTogglePause}
            aria-label={paused ? "Riprendi timer" : "Metti in pausa timer"}
            className={buttonClasses("secondary", "lg", "text-base")}
          >
            <Icon icon={paused ? Play : Pause} size="md" />
            {paused ? "Riprendi" : "Pausa"}
          </button>
        )}
        <button
          type="button"
          onClick={onCancel}
          aria-label="Annulla timer"
          className={buttonClasses("secondary", "lg", "text-base")}
        >
          <Icon icon={Square} size="md" /> Annulla
        </button>
      </div>
    </div>
  );
}
