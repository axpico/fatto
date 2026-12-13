import type { ReactNode } from "react";
import { Icon, type IconComponent } from "@/components/ui/Icon";

/** A document-style section: `.section-title` heading (with its icon) over a hairline rule, no box. */
export function FormSection({ title, icon, children }: { title: string; icon: IconComponent; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 space-y-3 border-t border-border-strong pt-3">
      <legend className="section-title float-left mb-3 flex w-full items-center gap-2">
        <Icon icon={icon} size="md" />
        {title}
      </legend>
      <div className="clear-both space-y-4">{children}</div>
    </fieldset>
  );
}
