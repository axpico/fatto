import type { SVGProps } from "react";

export function Mestolo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path d="M3 14h10a5 5 0 0 1-10 0z" />
      <path d="M11 14L20 4" />
    </svg>
  );
}
