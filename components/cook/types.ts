export type Step = {
  id: string;
  instruction: string;
  timerMinutes: number | null;
  optional: boolean;
  imageFilename: string | null;
};

export type Ingredient = { id: string; name: string; quantity: number | null; unit: string | null; optional: boolean };

export function requiredProgress(steps: Step[], index: number) {
  const total = Math.max(steps.filter((s) => !s.optional).length, 1);
  const current = steps.slice(0, index + 1).filter((s) => !s.optional).length;
  return { current, total };
}

export function formatClock(totalSeconds: number) {
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
}
