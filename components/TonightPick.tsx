"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarDays, Shuffle, SlidersHorizontal, Tag, X, Timer } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { heroTitleSize } from "@/lib/heroTitle";
import { Pentola, Tapparella } from "@/components/icons";
import { buttonClasses } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { UploadedImage } from "@/components/UploadedImage";
import { useHiddenRecipes } from "@/lib/pendingDeletes";
import { NETWORK_ERROR, reportIfFailed } from "@/lib/clientFetch";
import { decay, pickNext, timeBucket, type TimeBucket } from "@/lib/deckScore";

/** Trimmed shape the server sends: just what the hero and the scoring read. */
export type TonightCandidate = {
  id: string;
  title: string;
  photoUrl: string | null;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  tags: { id: string; name: string }[];
  // computed on the server so the client never needs Date.now() (no hydration mismatch)
  daysSinceCooked: number | null;
};

function lastCookedLabel(days: number | null) {
  if (days === null) return "mai cucinata";
  if (days === 0) return "ultima volta oggi";
  return `ultima volta ${days} ${days === 1 ? "giorno" : "giorni"} fa`;
}

export function TonightPick({ candidates, initialIndex }: { candidates: TonightCandidate[]; initialIndex: number }) {
  const toast = useToast();
  const hidden = useHiddenRecipes();
  const [currentId, setCurrentId] = useState(candidates[initialIndex]?.id);
  const [rejected, setRejected] = useState<ReadonlySet<string>>(new Set());
  const [pending, setPending] = useState(false);
  // "out": slats closing on the old recipe; "in": slats opening on the new one
  const [phase, setPhase] = useState<"idle" | "out" | "in">("idle");
  const swapRef = useRef<(() => void) | null>(null);
  const boosted = useRef(false);
  // in-session weights, same as the deck: "un'altra" lowers the odds of similar picks
  const tagWeight = useRef(new Map<string, number>());
  const timeWeight = useRef(new Map<TimeBucket, number>());

  // recipes deleted moments ago (still in their undo window) or paused with "Non stasera" are skipped
  const available = candidates.filter((c) => !hidden.has(c.id) && !rejected.has(c.id));
  const current = available.find((c) => c.id === currentId) ?? available[0] ?? null;

  // runs `apply` once the slats are closed; with reduced motion (or if animationend never fires)
  // it runs right away / after a short fallback, so the swap always happens
  function swap(apply: () => void) {
    if (swapRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      apply();
      return;
    }
    swapRef.current = apply;
    setPhase("out");
    window.setTimeout(finishSwap, 400);
  }

  function finishSwap() {
    const apply = swapRef.current;
    if (!apply) return;
    swapRef.current = null;
    apply();
    setPhase("in");
  }

  // client-side on purpose: the slot lives on <html> and is only known after hydration, so the
  // server-seeded first render stays untouched and a night re-pick happens inside the slat animation
  useEffect(() => {
    if (boosted.current) return;
    boosted.current = true;
    if (document.documentElement.dataset.slot !== "notte") return;
    timeWeight.current.set("quick", 3);
    if (!current || timeBucket(current) === "quick") return;
    const pick = pickNext(available, tagWeight.current, timeWeight.current);
    if (pick && pick.id !== current.id) swap(() => setCurrentId(pick.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount only
  }, []);

  function next(from: TonightCandidate, also?: () => void) {
    decay(from, tagWeight.current, timeWeight.current);
    const pick = pickNext(
      available.filter((c) => c.id !== from.id),
      tagWeight.current,
      timeWeight.current,
    );
    swap(() => {
      also?.();
      if (pick) setCurrentId(pick.id);
    });
  }

  async function reject(recipe: TonightCandidate) {
    if (pending) return;
    setPending(true);
    try {
      const res = await fetch("/api/swipe/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipeId: recipe.id }),
      });
      if (await reportIfFailed(res, toast)) return;
      // rejected set updates with the swap, or the old recipe would vanish before the slats close
      next(recipe, () => setRejected((prev) => new Set([...prev, recipe.id])));
    } catch {
      toast.error(NETWORK_ERROR);
    } finally {
      setPending(false);
    }
  }

  if (!current) {
    return (
      <section className="hour-block py-10" aria-labelledby="stasera-title">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h1 id="stasera-title" className="text-hero text-hour-ink">
            <span className="slot-giorno">Oggi</span>
            <span className="slot-sera">Stasera</span>
            <span className="slot-notte">Stasera</span>
          </h1>
          <p className="mt-4 text-lg font-semibold">Hai scartato tutto. Niente altro da proporre.</p>
          <Link href="/decidi" className={buttonClasses("hourOutline", "lg", "mt-5")}>
            Scegli con filtri
          </Link>
        </div>
      </section>
    );
  }

  const minutes = (current.prepTimeMinutes ?? 0) + (current.cookTimeMinutes ?? 0);
  const tags = current.tags.slice(0, 3).map((t) => t.name);
  // the 3 swapped blocks share one wrapper class; the first animationend swaps the recipe
  const slat = phase === "out" ? "slat-out" : phase === "in" ? "slat-in" : "";

  return (
    <section className="hour-block overflow-hidden" aria-labelledby="stasera-title">
      <div className={current.photoUrl ? "flex flex-col md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,36%)]" : ""}>
        <div className={`px-4 py-8 sm:px-6 sm:py-10 md:py-14 md:pl-[max(1.5rem,calc((100vw-48rem)/2+1.5rem))] ${current.photoUrl ? "" : "md:pr-[max(1.5rem,calc((100vw-48rem)/2+1.5rem))]"}`}>
          <Icon icon={Tapparella} size="lg" className="mb-2 text-hour-ink" />
          {/* sized to the column, not the viewport: 7 condensed caps must fit beside the photo */}
          <div className="[container-type:inline-size]">
            <h1 id="stasera-title" className="text-hero text-hour-ink" style={{ fontSize: "min(11rem, calc(100cqi / 4.2))" }}>
              <span className="slot-giorno">Oggi</span>
              <span className="slot-sera">Stasera</span>
              <span className="slot-notte">Stasera</span>
            </h1>
          </div>
          <div className={slat} onAnimationEnd={phase === "out" ? finishSwap : undefined}>
          <h2 className="mt-3 [container-type:inline-size]">
            <Link
              href={`/recipes/${current.id}`}
              className="text-hero block text-hour-ink [overflow-wrap:anywhere] transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hour-mark"
              style={{ fontSize: heroTitleSize(current.title, 7.5) }}
            >
              {current.title}
            </Link>
          </h2>
          <p className="data mt-4 flex flex-wrap gap-x-4 gap-y-1 text-hour-ink">
            {minutes > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <Icon icon={Timer} size="sm" /> {minutes} min
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Icon icon={CalendarDays} size="sm" /> {lastCookedLabel(current.daysSinceCooked)}
            </span>
            {tags.length > 0 && (
              <span className="inline-flex min-w-0 items-start gap-1.5 [overflow-wrap:anywhere]">
                <Icon icon={Tag} size="sm" /> <span className="min-w-0">{tags.join(" · ")}</span>
              </span>
            )}
          </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Link href={`/recipes/${current.id}/cook`} className={buttonClasses("hour", "lg", "w-full sm:w-auto")}>
              <Icon icon={Pentola} size="md" /> Cuciniamo
            </Link>
            <button
              type="button"
              onClick={() => next(current)}
              disabled={available.length < 2}
              className={buttonClasses("hourOutline", "lg", "flex-1 sm:flex-none")}
            >
              <Icon icon={Shuffle} size="sm" /> Un&apos;altra
            </button>
            <button
              type="button"
              onClick={() => reject(current)}
              disabled={pending}
              className={buttonClasses("hourOutline", "lg", "flex-1 sm:flex-none")}
            >
              <Icon icon={X} size="sm" /> Non stasera
            </button>
          </div>
          <Link
            href="/decidi"
            className="mt-4 inline-flex min-h-10 items-center text-sm font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hour-mark"
          >
            <Icon icon={SlidersHorizontal} size="sm" className="mr-1.5" /> Scegli con filtri
          </Link>
        </div>

        {current.photoUrl && (
          // flush to the viewport's right edge, cut off by it: no page padding on this side.
          // On mobile it goes first: below the actions it fell under the fold and the bottom nav
          <div className={`relative order-first h-48 sm:h-64 md:order-none md:h-auto ${slat}`} onAnimationEnd={phase === "out" ? finishSwap : undefined}>
            <UploadedImage
              key={current.id}
              filename={current.photoUrl}
              alt={current.title}
              // absolute on desktop: the text column sets the row height, a tall photo is cropped to it
              className="h-full w-full object-cover md:absolute md:inset-0"
            />
          </div>
        )}
      </div>
    </section>
  );
}
