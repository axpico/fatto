import type { SVGProps } from "react";

export function Pentola(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path d="M4 10h16v10H4z" />
      <path d="M4 13H1.5M20 13h2.5" />
      <path d="M7 10V7.5h10V10" />
      <path d="M12 7.5V5" />
    </svg>
  );
}
