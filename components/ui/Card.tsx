import type { HTMLAttributes } from "react";

// Same flat 1px-border surface as the .panel class (minus its padding: Card callers set their own).
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={["rounded-xl border border-border bg-surface", className].filter(Boolean).join(" ")} {...props} />;
}
