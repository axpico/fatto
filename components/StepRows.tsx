"use client";

import { X, ImagePlus, Timer } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { FilePicker, FileChip } from "@/components/recipe-form/FilePicker";
import { inputClasses } from "@/components/ui/Input";
import { Checkbox } from "@/components/ui/Checkbox";
import { ReorderableRows } from "@/components/ui/ReorderableRows";
import { UploadedImage } from "@/components/UploadedImage";

export type StepRow = {
  instruction: string;
  timerMinutes: number | null;
  optional: boolean;
  imageFilename: string | null;
  imageFile: File | null;
};

export function StepRows({
  value,
  onChange,
}: {
  value: StepRow[];
  onChange: (rows: StepRow[]) => void;
}) {
  return (
    <ReorderableRows
      items={value}
      onChange={onChange}
      itemLabel="passaggio"
      addLabel="Aggiungi passaggio"
      onAdd={() => ({ instruction: "", timerMinutes: null, optional: false, imageFilename: null, imageFile: null })}
      optionalInline={false}
      renderIndex={(index) => (
        <span className="font-display text-3xl font-extrabold leading-none text-hour-mark [font-stretch:68%]">
          {index + 1}
        </span>
      )}
      renderFields={(row, _index, update) => (
        <>
          <textarea
            placeholder="Descrivi il passaggio"
            aria-label="Passaggio"
            value={row.instruction}
            onChange={(e) => update({ instruction: e.target.value })}
            rows={4}
            className={`min-w-0 w-full flex-1 basis-full sm:basis-0 ${inputClasses}`}
          />
          <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
            <Icon icon={Timer} size="sm" />
            <input
              type="number"
              inputMode="numeric"
              placeholder="Min"
              aria-label="Minuti timer"
              value={row.timerMinutes ?? ""}
              onChange={(e) => update({ timerMinutes: e.target.value ? Number(e.target.value) : null })}
              className={`data w-16 [appearance:textfield] ${inputClasses} [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
            />
            min
          </label>
        </>
      )}
      renderOptional={(row, _index, update) => (
        <div className="flex flex-wrap items-center gap-3">
          <Checkbox
            label="Facoltativo"
            checked={row.optional}
            onChange={(e) => update({ optional: e.target.checked })}
          />
          <div className="flex min-w-0 items-center gap-2">
            {row.imageFilename && !row.imageFile && (
              <UploadedImage filename={row.imageFilename} alt="" className="h-10 w-10 rounded-sm object-cover" />
            )}
            <FilePicker
              icon={ImagePlus}
              label="Immagine"
              ariaLabel="Immagine passaggio"
              accept="image/*"
              capture="environment"
              onFiles={(files) => update({ imageFile: files?.[0] ?? null })}
            />
            {row.imageFile && <FileChip name={row.imageFile.name} />}
            {(row.imageFilename || row.imageFile) && (
              <button
                type="button"
                onClick={() => update({ imageFilename: null, imageFile: null })}
                aria-label="Rimuovi immagine passaggio"
                className="flex min-h-9 min-w-9 items-center justify-center text-muted-foreground hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hour-mark"
              >
                <Icon icon={X} size="sm" />
              </button>
            )}
          </div>
        </div>
      )}
    />
  );
}
