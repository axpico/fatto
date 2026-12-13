import type { ComponentType, SVGProps } from "react";

const SIZES = { sm: 16, md: 20, lg: 28, xl: 40 } as const;

export type IconSize = keyof typeof SIZES;
// lucide icons and our own components/icons/* both fit this: they spread props onto the <svg>
export type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

/** The only way to render an icon: house stroke style (square caps, miter joins, matches the cut
 *  Archivo type), decorative (aria-hidden) unless `label` is given. */
export function Icon({
  icon: Glyph,
  size = "md",
  className,
  label,
}: {
  icon: IconComponent;
  size?: IconSize;
  className?: string;
  label?: string;
}) {
  const px = SIZES[size];
  return (
    <Glyph
      width={px}
      height={px}
      strokeWidth={2.25}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={`shrink-0 ${className ?? ""}`.trim()}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    />
  );
}
