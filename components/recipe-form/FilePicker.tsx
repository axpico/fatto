import type { IconComponent } from "@/components/ui/Icon";
import { Icon } from "@/components/ui/Icon";
import { buttonClasses } from "@/components/ui/Button";

/** Native file input hidden (sr-only) behind a secondary-button label; the label shows the focus
 *  ring when the input has keyboard focus. */
export function FilePicker({
  icon,
  label,
  ariaLabel,
  accept,
  multiple,
  capture,
  disabled,
  onFiles,
  className = "",
}: {
  icon: IconComponent;
  label: string;
  ariaLabel?: string;
  accept: string;
  multiple?: boolean;
  capture?: "environment" | "user";
  disabled?: boolean;
  onFiles: (files: FileList | null, input: HTMLInputElement) => void;
  className?: string;
}) {
  return (
    <label
      className={buttonClasses(
        "secondary",
        "sm",
        `cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-hour-mark has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background${disabled ? " pointer-events-none opacity-50" : ""} ${className}`,
      )}
    >
      <Icon icon={icon} size="sm" />
      {label}
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        capture={capture}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onFiles(e.target.files, e.target)}
        className="sr-only"
      />
    </label>
  );
}

/** Chosen-file chip: filename, truncated. */
export function FileChip({ name }: { name: string }) {
  return (
    <span className="data inline-flex max-w-full items-center rounded-sm border border-border bg-surface-secondary px-2 py-1 text-foreground">
      <span className="truncate">{name}</span>
    </span>
  );
}
