import { forwardRef, type ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "destructive" | "ghost" | "overlay" | "hour" | "hourOutline";
type Size = "sm" | "md" | "lg" | "icon";

// Shared with hand-rolled buttons (e.g. CookingModeViewer's large touch-friendly CTAs) that don't
// fit the sm/md/lg size scale but still want the same press/hover feel as ui/Button.
export const pressableTransition = "transition-[background-color,transform] duration-200 active:translate-y-px";

const base =
  "press inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md font-medium transition-[background-color,border-color,color,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hour-mark focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary-hover",
  secondary:
    "border border-border bg-surface text-foreground hover:border-border-strong hover:bg-surface-secondary",
  destructive: "border border-destructive/30 bg-surface text-destructive hover:bg-destructive/10",
  ghost: "shadow-none text-muted-foreground hover:bg-surface-secondary hover:text-foreground",
  /** controls sitting on a photo */
  overlay: "shadow-none bg-scrim text-white backdrop-blur-sm hover:brightness-125",
  /** controls sitting on the hour block: its own ink, so they read the same in light and dark */
  hour: "bg-hour-ink text-hour-bg hover:opacity-90",
  hourOutline: "shadow-none border-2 border-hour-ink text-hour-ink hover:bg-hour-ink/10",
};

const sizes: Record<Size, string> = {
  sm: "min-h-9 px-3 text-sm",
  md: "px-4 text-sm",
  lg: "min-h-12 px-5 text-base",
  /** 44px square touch target */
  icon: "min-h-11 min-w-11 shrink-0 p-0",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className = "") {
  return [base, variants[variant], sizes[size], className].filter(Boolean).join(" ");
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size };

export const Button = forwardRef<HTMLButtonElement, Props>(
  ({ variant = "primary", size = "md", className, ...props }, ref) => (
    <button ref={ref} className={buttonClasses(variant, size, className)} {...props} />
  ),
);
Button.displayName = "Button";
