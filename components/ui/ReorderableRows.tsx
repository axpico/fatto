"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, Plus, ChevronUp, ChevronDown } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { moveItem } from "@/lib/arrayMove";

// 32px square icon buttons (reorder, delete); the move buttons stay real buttons for keyboard/AT users
export const rowButtonClasses =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hour-mark disabled:opacity-30 sm:mt-1";

function newKey() {
  return crypto.randomUUID();
}

export function ReorderableRows<T>({
  items,
  onChange,
  itemLabel,
  addLabel,
  onAdd,
  renderFields,
  renderOptional,
  renderIndex,
  optionalInline = true,
}: {
  items: T[];
  onChange: (rows: T[]) => void;
  /** Used in aria-labels, e.g. "ingrediente" / "passaggio". */
  itemLabel: string;
  addLabel: string;
  onAdd: () => T;
  renderFields: (item: T, index: number, update: (patch: Partial<T>) => void) => ReactNode;
  renderOptional?: (item: T, index: number, update: (patch: Partial<T>) => void) => ReactNode;
  /** Optional label (e.g. step number) shown before the move-up/down buttons. */
  renderIndex?: (index: number) => ReactNode;
  /** true: renderOptional sits on the same line as the fields; false: on its own line below. */
  optionalInline?: boolean;
}) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  // set by add(): the new row only exists in the DOM after the parent re-renders with it
  const focusNewRowRef = useRef(false);
  useEffect(() => {
    if (!focusNewRowRef.current) return;
    focusNewRowRef.current = false;
    const rows = containerRef.current?.querySelectorAll("[data-row]");
    rows?.[rows.length - 1]?.querySelector<HTMLElement>("input, textarea")?.focus();
  }, [items.length]);

  // Rows carry no stable id and update() spreads a fresh object on every keystroke, so neither
  // index nor object identity is a safe React key for the FLIP reorder animation below. We keep a
  // parallel array of generated keys, mutated in lockstep with every move/add/remove this
  // component performs. ponytail: if a parent ever swaps in a same-length-but-reordered items
  // array *without* going through these handlers, this resync can't tell and the animation will
  // misattribute rows to keys — upgrade path is a real stable `id` on the row type.
  const [keys, setKeys] = useState<string[]>(() => items.map(newKey));
  if (keys.length !== items.length) {
    setKeys(items.map((_, i) => keys[i] ?? newKey()));
  }

  function move(from: number, to: number) {
    onChange(moveItem(items, from, to));
    setKeys((k) => moveItem(k, from, to));
  }

  function update(index: number, patch: Partial<T>) {
    onChange(items.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function remove(index: number) {
    onChange(items.filter((_, i) => i !== index));
    setKeys((k) => k.filter((_, i) => i !== index));
  }

  function add() {
    focusNewRowRef.current = true;
    onChange([...items, onAdd()]);
    setKeys((k) => [...k, newKey()]);
  }

  return (
    <div ref={containerRef}>
      <AnimatePresence initial={false}>
        {items.map((row, index) => (
          <motion.div
            key={keys[index] ?? index}
            layout
            data-row
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            draggable
            onDragStart={() => setDragIndex(index)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIndex !== null && dragIndex !== index) move(dragIndex, index);
              setDragIndex(null);
            }}
            onDragEnd={() => setDragIndex(null)}
            className={`flex flex-wrap items-start [reading-flow:flex-visual] gap-x-2 gap-y-1.5 border-b border-border py-3 transition-opacity ${dragIndex === index ? "opacity-40" : ""}`}
          >
            <div className="order-1 flex shrink-0 items-center gap-0.5">
              {renderIndex && <span className="mr-1 min-w-9">{renderIndex(index)}</span>}
              <button
                type="button"
                onClick={() => move(index, index - 1)}
                disabled={index === 0}
                aria-label={`Sposta ${itemLabel} su`}
                className={`${rowButtonClasses} hover:text-foreground`}
              >
                <Icon icon={ChevronUp} size="sm" />
              </button>
              <button
                type="button"
                onClick={() => move(index, index + 1)}
                disabled={index === items.length - 1}
                aria-label={`Sposta ${itemLabel} giù`}
                className={`${rowButtonClasses} hover:text-foreground`}
              >
                <Icon icon={ChevronDown} size="sm" />
              </button>
            </div>
            <div className="order-2 flex min-w-[14rem] flex-1 basis-full sm:basis-0 flex-wrap items-start gap-2">
              {renderFields(row, index, (patch) => update(index, patch))}
            </div>
            {renderOptional && (
              <div className={optionalInline ? "order-3 flex h-10 items-center whitespace-nowrap" : "order-5 w-full sm:pl-1"}>
                {renderOptional(row, index, (patch) => update(index, patch))}
              </div>
            )}
            <button
              type="button"
              onClick={() => remove(index)}
              aria-label={`Rimuovi ${itemLabel}`}
              className={`${rowButtonClasses} order-1 ml-auto hover:text-destructive sm:order-4 sm:ml-0`}
            >
              <Icon icon={X} size="sm" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
      <Button type="button" variant="secondary" size="sm" onClick={add} className="mt-3 border-dashed">
        <Icon icon={Plus} size="sm" /> {addLabel}
      </Button>
    </div>
  );
}
