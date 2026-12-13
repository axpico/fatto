import type { SVGProps } from "react";

export function Tapparella(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path d="M4 3h16v18H4z" />
      <path d="M4 12h16M4 15.5h16M4 19h16" />
      <path d="M12 3v5" />
    </svg>
  );
}
