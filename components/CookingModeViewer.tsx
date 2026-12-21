"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, HelpCircle } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { FattoStamp } from "@/components/motion/FattoStamp";
import { type ModalHandle, Modal } from "@/components/ui/Modal";
import { ConfirmDialog, type ConfirmDialogHandle } from "@/components/ui/ConfirmDialog";
import { ServingsAdjuster } from "@/components/ServingsAdjuster";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { useCookLog } from "@/lib/useCookLog";
import { useCookSession } from "@/lib/useCookSession";
import { clearCheckedIngredients } from "@/lib/useCheckedIngredients";
import { UploadedImage } from "@/components/UploadedImage";
import { buttonClasses } from "@/components/ui/Button";
import { speak, useVoiceControl } from "@/lib/useVoiceControl";
import { useWakeLock } from "@/lib/useWakeLock";
import { useCookTimers, type CookTimersState } from "@/lib/useCookTimers";
import { playBeep, showSystemNotification } from "@/lib/cookAlerts";
import { requiredProgress, formatClock, type Ingredient, type Step } from "@/components/cook/types";
import { CookTimerPanel } from "@/components/cook/CookTimerPanel";
import { RingingBanner } from "@/components/cook/RingingBanner";
import { CookHeader } from "@/components/cook/CookHeader";
import { StepIngredientChips } from "@/components/cook/StepIngredientChips";
import { CookDone } from "@/components/cook/CookDone";
import { StepsSheet, VoiceHelpSheet } from "@/components/cook/CookSheets";

const NOTES_AUTOSAVE_MS = 800;
const RING_INTERVAL_MS = 3000;

type CookSessionData = { index: number; timers: CookTimersState };

const stepVariants = {
  enter: (dir: 1 | -1) => ({ opacity: 0, x: dir * 24 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: 1 | -1) => ({ opacity: 0, x: dir * -24 }),
};

export function CookingModeViewer({
  recipeId,
  title,
  steps,
  ingredients,
  baseServings,
}: {
  recipeId: string;
  title: string;
  steps: Step[];
  ingredients: Ingredient[];
  baseServings: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const cookLog = useCookLog(recipeId);
  const reduceMotion = useReducedMotion();
  const session = useCookSession<CookSessionData>(recipeId);
  const [index, setIndex] = useState(() => session.restored?.index ?? 0);
  const [announcement, setAnnouncement] = useState("");
  const [trackedIndex, setTrackedIndex] = useState(() => session.restored?.index ?? 0);
  const [marking, setMarking] = useState(false);
  const [cookLogId, setCookLogId] = useState<string | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [logSaved, setLogSaved] = useState(false);
  const [stamped, setStamped] = useState(false);
  const notesTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [dragX, setDragX] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);
  const ingredientsModalRef = useRef<ModalHandle>(null);
  const stepsModalRef = useRef<ModalHandle>(null);
  const voiceHelpModalRef = useRef<ModalHandle>(null);
  const exitDialogRef = useRef<ConfirmDialogHandle>(null);

  useWakeLock(() => toast.error("Lo schermo potrebbe spegnersi automaticamente durante la cottura."));

  const step = steps[index];
  const isDone = index === steps.length;

  // finished timers keep beeping (and stay in the banner) until acknowledged
  const [ringing, setRinging] = useState<number[]>([]);
  function handleTimerFinish(stepIndex: number) {
    setAnnouncement(stepIndex === index ? "Timer terminato" : `Timer del passaggio ${stepIndex + 1} terminato`);
    setRinging((r) => (r.includes(stepIndex) ? r : [...r, stepIndex]));
    if (document.visibilityState !== "visible") {
      showSystemNotification(`Timer passaggio ${stepIndex + 1} terminato`, { body: title, tag: `timer-${recipeId}-${stepIndex}` });
    }
  }
  function acknowledge(stepIndex: number) {
    setRinging((r) => r.filter((i) => i !== stepIndex));
  }
  useEffect(() => {
    if (ringing.length === 0) return;
    const id = setInterval(() => {
      playBeep();
      navigator.vibrate?.(300);
    }, RING_INTERVAL_MS);
    return () => clearInterval(id);
  }, [ringing.length]);
  const cookTimers = useCookTimers(session.restored?.timers ?? {}, handleTimerFinish);
  const remaining = cookTimers.remainingFor(index);
  const timerPaused = cookTimers.isPaused(index);

  // annuncio discreto di cambio passaggio, calcolato durante il render (non in un effect) per
  // evitare il pattern "setState sincrono dentro un effect" — il timer segue la stessa logica
  // dentro useCookTimers (vedi onFinish sopra)
  if (index !== trackedIndex) {
    setTrackedIndex(index);
    const p = requiredProgress(steps, Math.min(index, steps.length - 1));
    setAnnouncement(isDone ? "Ricetta completata" : `Passaggio ${p.current} di ${p.total}`);
  }

  // sessione salvata per ricetta (passaggio corrente + timer), cancellata solo all'uscita esplicita
  // (bottone chiudi, "Torna alla ricetta", o al termine della cottura) — così sopravvive a
  // ricarica/passaggio in background ma non resta appesa dopo che l'hai davvero finita
  useEffect(() => {
    session.save({ index, timers: cookTimers.timers });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- session.save ha lo stesso comportamento ad ogni render, non serve nelle deps
  }, [index, cookTimers.timers]);

  function next() {
    setDirection(1);
    setIndex((i) => Math.min(i + 1, steps.length));
  }
  function prev() {
    setDirection(-1);
    setIndex((i) => Math.max(i - 1, 0));
  }
  function jumpTo(stepNumber: number) {
    const target = Math.min(Math.max(stepNumber - 1, 0), steps.length - 1);
    setDirection(target >= index ? 1 : -1);
    setIndex(target);
  }
  function handleStartTimer() {
    if (!step || step.timerMinutes === null) return;
    cookTimers.start(index, step.timerMinutes);
    acknowledge(index);
    // asked once, on the first timer: the moment the user can see why it's useful
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
    setAnnouncement(`Timer avviato: ${step.timerMinutes} minuti`);
  }
  function handleTogglePause() {
    const willPause = !timerPaused;
    cookTimers.togglePause(index);
    setAnnouncement(willPause ? "Timer in pausa" : "Timer ripreso");
  }
  function handleCancelTimer() {
    cookTimers.cancel(index);
    acknowledge(index);
    setAnnouncement("Timer annullato");
  }

  async function handleExit() {
    if (index > 0 || cookTimers.active.length > 0) {
      const confirmed = await exitDialogRef.current?.open();
      if (!confirmed) return;
    }
    exitNow();
  }

  function exitNow() {
    session.clear();
    clearCheckedIngredients(recipeId);
    router.push(`/recipes/${recipeId}`);
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // Space/arrows on a focused control must keep their native meaning (press the button)
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select, button, a, dialog")) return;
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === " " && step) {
        e.preventDefault();
        if (remaining === null) handleStartTimer();
        else handleTogglePause();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  async function markCooked() {
    setMarking(true);
    const log = await cookLog.markCooked<{ id: string }>();
    setMarking(false);
    if (!log) return;
    setCookLogId(log.id);
    session.clear();
    clearCheckedIngredients(recipeId);
    toast.success("Ricetta segnata come cucinata.");
  }

  async function patchCookLog(patch: { rating?: number | null; notes?: string | null }) {
    if (!cookLogId) return;
    const ok = await cookLog.patchCookLog(cookLogId, patch);
    // inline "Salvato" instead of a toast: every star tap / pause in typing would stack one
    if (ok) setLogSaved(true);
  }

  // notes autosave while typing (blur alone can be lost on mobile navigation)
  function handleNotesChange(notes: string) {
    setLogSaved(false);
    if (notesTimerRef.current) clearTimeout(notesTimerRef.current);
    notesTimerRef.current = setTimeout(() => patchCookLog({ notes: notes || null }), NOTES_AUTOSAVE_MS);
  }

  function flushNotes(notes: string) {
    if (notesTimerRef.current) clearTimeout(notesTimerRef.current);
    notesTimerRef.current = null;
    patchCookLog({ notes: notes || null });
  }

  const voice = useVoiceControl({
    next,
    prev,
    startTimer: handleStartTimer,
    pauseTimer: handleTogglePause,
    cancelTimer: handleCancelTimer,
    repeat: () => step && speak(step.instruction),
    jump: jumpTo,
    timeLeft: () => {
      if (remaining === null) speak("Nessun timer attivo");
      else speak(`Mancano ${Math.ceil(remaining / 60)} minuti`);
    },
  }, () => toast.error("Microfono non disponibile: controlla i permessi del browser."));

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX;
  }
  function handleTouchMove(e: React.TouchEvent) {
    if (touchStartX.current === null || reduceMotion) return;
    setDragX(e.touches[0].clientX - touchStartX.current);
  }
  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(delta) > 50) {
      if (delta < 0) next();
      else prev();
    }
    touchStartX.current = null;
    setDragX(0);
  }

  const progress = requiredProgress(steps, Math.min(index, steps.length - 1));
  const otherActiveTimers = cookTimers.active.filter((t) => t.stepIndex !== index);
  const timerFinished = ringing.includes(index) && remaining === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-background text-foreground"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <CookHeader
        title={title}
        progressLabel={isDone ? "Ricetta completata" : `Passo ${progress.current} / ${progress.total}`}
        hasIngredients={ingredients.length > 0}
        voiceSupported={voice.supported}
        listening={voice.listening}
        onToggleVoice={voice.toggle}
        onExit={handleExit}
        ingredientsModalRef={ingredientsModalRef}
        stepsModalRef={stepsModalRef}
        voiceHelpModalRef={voiceHelpModalRef}
      />

      {!isDone && (
        <div className="relative z-10 flex gap-1 overflow-x-auto px-4 pt-1" role="group" aria-label="Vai al passaggio">
          {steps.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => jumpTo(i + 1)}
              aria-label={`Vai al passaggio ${i + 1}`}
              aria-current={i === index}
              className="flex min-h-11 min-w-8 flex-1 shrink-0 items-center justify-center"
            >
              <span
                className={`h-1.5 w-full rounded-sm transition-colors duration-300 ${
                  i === index
                    ? "bg-hour-mark"
                    : i < index
                      ? "bg-foreground"
                      : s.optional
                        ? "border border-muted-foreground"
                        : "bg-surface-sunken"
                }`}
              />
            </button>
          ))}
        </div>
      )}

      <RingingBanner ringing={ringing} currentIndex={index} onAcknowledge={acknowledge} onGo={(i) => jumpTo(i + 1)} />

      {voice.notUnderstood && (
        <p className="relative z-10 px-4 pt-2 text-center text-sm text-muted-foreground" aria-live="polite">
          Non ho capito: tocca <Icon icon={HelpCircle} size="sm" className="inline" /> per i comandi
        </p>
      )}

      {otherActiveTimers.length > 0 && (
        <div className="relative z-10 flex gap-2 overflow-x-auto px-4 pt-2" role="group" aria-label="Timer attivi">
          {otherActiveTimers.map((t) => (
            <button
              key={t.stepIndex}
              type="button"
              onClick={() => jumpTo(t.stepIndex + 1)}
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-md border border-border-strong bg-surface px-3 text-sm font-medium hover:bg-surface-secondary"
            >
              <span className="text-muted-foreground">Passaggio {t.stepIndex + 1}</span>
              <span className="font-mono text-lg font-bold tabular-nums text-foreground">
                {t.paused ? "· " : ""}
                {formatClock(t.remaining)}
              </span>
            </button>
          ))}
        </div>
      )}

      <AnimatePresence mode="wait" initial={false} custom={direction}>
      <motion.div
        key={isDone ? "done" : step.id}
        custom={direction}
        variants={stepVariants}
        initial={reduceMotion ? false : "enter"}
        animate="center"
        exit={reduceMotion ? undefined : "exit"}
        transition={{ duration: reduceMotion ? 0 : 0.2, ease: "easeOut" }}
        className="flex min-h-0 flex-1 flex-col"
      >
      {isDone ? (
        <CookDone
          cookLogId={cookLogId}
          marking={marking}
          rating={rating}
          logSaved={logSaved}
          onMarkCooked={markCooked}
          onRate={(n) => {
            setRating(n);
            setLogSaved(false);
            patchCookLog({ rating: n });
          }}
          onNotesChange={handleNotesChange}
          onNotesBlur={flushNotes}
          onExit={exitNow}
        />
      ) : (
        <div
          className="relative z-10 flex flex-1 flex-col items-center justify-center-safe gap-6 overflow-y-auto px-6 py-6"
          style={
            dragX !== 0
              ? { transform: `translateX(${dragX * 0.4}px)` }
              : { transform: "translateX(0)", transition: "transform 150ms ease-out" }
          }
        >
          <div key={index} className="slat-in flex w-full flex-col items-center gap-6">
            {step.imageFilename && (
              <UploadedImage
                filename={step.imageFilename}
                alt=""
                className="max-h-48 w-full max-w-sm rounded-md object-cover"
              />
            )}
            {step.optional && (
              <div className="flex items-center gap-2">
                <Badge variant="neutral" size="sm">
                  facoltativo
                </Badge>
                <button
                  type="button"
                  onClick={next}
                  className="min-h-11 px-3 text-base font-medium text-muted-foreground underline hover:text-foreground"
                >
                  Salta
                </button>
              </div>
            )}
            <p className="max-w-[30ch] text-balance text-center text-[clamp(1.5rem,4.5vw,2.75rem)] font-semibold leading-snug">
              {step.instruction}
            </p>

            {step.timerMinutes !== null && (
              <CookTimerPanel
                timerMinutes={step.timerMinutes}
                remaining={remaining}
                paused={timerPaused}
                finished={timerFinished}
                onStart={handleStartTimer}
                onTogglePause={handleTogglePause}
                onCancel={handleCancelTimer}
              />
            )}

            <StepIngredientChips
              recipeId={recipeId}
              baseServings={baseServings}
              instruction={step.instruction}
              ingredients={ingredients}
            />
          </div>
        </div>
      )}
      </motion.div>
      </AnimatePresence>

      {!isDone && (
        <div className="relative z-10 grid grid-cols-2 gap-3 p-4 [@media(max-height:500px)]:pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={prev}
            disabled={index === 0}
            className={buttonClasses("secondary", "lg", "min-h-20 text-2xl [@media(max-height:500px)]:min-h-12 [@media(max-height:500px)]:text-lg")}
          >
            <Icon icon={ArrowLeft} size="lg" /> Indietro
          </button>
          <button type="button" onClick={next} className={buttonClasses("primary", "lg", "min-h-20 text-2xl [@media(max-height:500px)]:min-h-12 [@media(max-height:500px)]:text-lg")}>
            Avanti <Icon icon={ArrowRight} size="lg" />
          </button>
        </div>
      )}

      {isDone && !stamped && <FattoStamp onDone={() => setStamped(true)} />}

      <Modal ref={ingredientsModalRef} variant="sheet" title="Ingredienti">
        <ServingsAdjuster recipeId={recipeId} baseServings={baseServings} ingredients={ingredients} />
      </Modal>

      <StepsSheet
        modalRef={stepsModalRef}
        steps={steps}
        index={index}
        onJump={jumpTo}
        recipeId={recipeId}
        baseServings={baseServings}
        ingredients={ingredients}
      />

      <VoiceHelpSheet modalRef={voiceHelpModalRef} />

      <ConfirmDialog
        ref={exitDialogRef}
        title="Interrompere la cottura?"
        description={
          cookTimers.active.length > 0
            ? "Il passaggio raggiunto e i timer in corso andranno persi."
            : "Il passaggio raggiunto andrà perso."
        }
        confirmLabel="Esci"
      />
    </div>
  );
}
