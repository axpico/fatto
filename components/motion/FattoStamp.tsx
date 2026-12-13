"use client";

import { useEffect } from "react";

// CSS-only "FATTO" stamp in the hour colors: scales/rotates in, holds, fades. Overlays its
// nearest positioned ancestor (absolute inset-0) so it never pushes the layout.
// colorVar overrides the ink color (e.g. "--muted-foreground" for a rejected card); count and
// opacity are accepted only so callers of the old CookedCelebration keep compiling.
export function FattoStamp({
  onDone,
  colorVar,
  opacity = 1,
  durationMs = 1200,
}: {
  onDone: () => void;
  colorVar?: string;
  count?: number;
  opacity?: number;
  durationMs?: number;
}) {
  // onDone must fire even with reduced motion (the stamp is skipped then) — anything gating
  // navigation on it (e.g. the swipe deck) would otherwise hang forever.
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (reduced) {
      onDone();
      return;
    }
    const timer = setTimeout(onDone, durationMs);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per mount
  }, [reduced]);

  if (reduced) return null;

  const color = colorVar ? `var(${colorVar})` : "var(--hour-mark)";
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden">
      <span
        className="fatto-stamp font-display select-none border-4 px-4 py-1 text-[clamp(4rem,22vw,9rem)] uppercase leading-[0.85]"
        style={{ color, borderColor: color, opacity, ["--stamp-duration" as string]: `${durationMs}ms` }}
      >
        Fatto
      </span>
    </div>
  );
}
