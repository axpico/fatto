import type { ReactNode } from "react";
import { Icon, type IconComponent } from "@/components/ui/Icon";

/** Flat: a top hairline and generous space, no box. */
export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: IconComponent;
}) {
  return (
    <div className="border-t border-border px-4 py-12 text-center sm:py-16">
      {icon && <Icon icon={icon} size="xl" className="mx-auto mb-4 text-muted-foreground" />}
      <p className="font-display text-lg font-semibold text-foreground">{title}</p>
      {description && <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
