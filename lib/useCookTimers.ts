import { useEffect, useRef, useState } from "react";
import { playBeep } from "@/lib/cookAlerts";

export type CookTimerEntry = {
  endAt: number | null;
  remainingAtPause: number | null;
  totalSeconds: number;
};
export type CookTimersState = Record<number, CookTimerEntry>;

function remainingOf(entry: CookTimerEntry | undefined, now: number): number | null {
  if (!entry) return null;
  if (entry.endAt !== null) return Math.max(0, Math.round((entry.endAt - now) / 1000));
  return entry.remainingAtPause;
}

// Timer multipli, uno per passaggio: sopravvivono alla navigazione tra passaggi (a differenza del
// vecchio timer singolo legato al passaggio corrente). Basati su un endAt (timestamp assoluto), non
// su un countdown decrementato ogni secondo, così restano corretti anche dopo che l'app è stata in
// background (dove i timer JS vengono sospesi/rallentati dal browser) — e quindi anche dopo un
// ripristino di sessione da localStorage.
export function useCookTimers(initial: CookTimersState, onFinish: (stepIndex: number) => void) {
  const [timers, setTimers] = useState<CookTimersState>(initial);
  const [now, setNow] = useState(() => Date.now());
  const firedRef = useRef<Set<number>>(new Set());
  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    onFinishRef.current = onFinish;
  });

  const hasRunning = Object.values(timers).some((t) => t.endAt !== null && t.endAt > now);
  useEffect(() => {
    if (!hasRunning) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hasRunning]);

  useEffect(() => {
    for (const [key, entry] of Object.entries(timers)) {
      const stepIndex = Number(key);
      const remaining = remainingOf(entry, now);
      if (remaining === 0 && entry.endAt !== null && !firedRef.current.has(stepIndex)) {
        firedRef.current.add(stepIndex);
        playBeep();
        navigator.vibrate?.(500);
        onFinishRef.current(stepIndex);
      }
    }
  }, [now, timers]);

  function start(stepIndex: number, minutes: number) {
    firedRef.current.delete(stepIndex);
    setTimers((t) => ({
      ...t,
      [stepIndex]: { endAt: Date.now() + minutes * 60_000, remainingAtPause: null, totalSeconds: minutes * 60 },
    }));
  }

  function togglePause(stepIndex: number) {
    setTimers((t) => {
      const entry = t[stepIndex];
      if (!entry) return t;
      if (entry.endAt !== null) {
        return { ...t, [stepIndex]: { ...entry, endAt: null, remainingAtPause: remainingOf(entry, Date.now()) } };
      }
      if (entry.remainingAtPause !== null) {
        return {
          ...t,
          [stepIndex]: { ...entry, endAt: Date.now() + entry.remainingAtPause * 1000, remainingAtPause: null },
        };
      }
      return t;
    });
  }

  function cancel(stepIndex: number) {
    firedRef.current.delete(stepIndex);
    setTimers((t) => {
      const next = { ...t };
      delete next[stepIndex];
      return next;
    });
  }

  function remainingFor(stepIndex: number): number | null {
    return remainingOf(timers[stepIndex], now);
  }

  function isPaused(stepIndex: number): boolean {
    const entry = timers[stepIndex];
    return !!entry && entry.endAt === null && entry.remainingAtPause !== null;
  }

  const active = Object.entries(timers)
    .map(([key, entry]) => ({
      stepIndex: Number(key),
      remaining: remainingOf(entry, now) ?? 0,
      paused: entry.endAt === null,
    }))
    .sort((a, b) => a.stepIndex - b.stepIndex);

  return { timers, active, start, togglePause, cancel, remainingFor, isPaused };
}
