import type { SVGProps } from "react";

export function Timbro(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path d="M10 3h4v7h-4z" />
      <path d="M6 10h12v5H6z" />
      <path d="M3 21h18M3 18h18" />
    </svg>
  );
}
