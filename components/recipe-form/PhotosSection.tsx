import { X, ChevronLeft, ChevronRight, ImagePlus, Camera } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { FilePicker } from "./FilePicker";
import { FormSection } from "./FormSection";
import type { RecipeFormData } from "@/components/RecipeForm";

const iconButtonClasses = "flex min-h-9 min-w-9 items-center justify-center rounded-sm border border-border";

export function PhotosSection({
  photos,
  onAdd,
  onRemove,
  onMove,
}: {
  photos: RecipeFormData["photos"];
  onAdd: (files: FileList | null) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, direction: -1 | 1) => void;
}) {
  return (
    <FormSection title="Foto" icon={Camera}>
      <p className="text-xs text-muted-foreground">La prima foto è la copertina.</p>
      {photos.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {photos.map((item, index) => (
            <div key={index} className="relative pb-3 pr-1 pt-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.kind === "existing" ? `/api/uploads/${item.filename}` : item.previewUrl}
                alt=""
                className="h-24 w-24 rounded-sm object-cover"
              />
              {index === 0 && (
                <span className="absolute left-2 top-2 rounded-sm bg-scrim px-2 py-0.5 text-xs font-medium text-white">
                  Copertina
                </span>
              )}
              <button
                type="button"
                onClick={() => onRemove(index)}
                aria-label="Rimuovi foto"
                className={`absolute -right-1 -top-1 border-destructive bg-destructive text-primary-foreground ${iconButtonClasses}`}
              >
                <Icon icon={X} size="sm" />
              </button>
              <div className="absolute -bottom-1 left-1/2 flex -translate-x-1/2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onMove(index, -1)}
                  disabled={index === 0}
                  aria-label="Sposta foto a sinistra"
                  className={`bg-surface text-foreground disabled:opacity-30 ${iconButtonClasses}`}
                >
                  <Icon icon={ChevronLeft} size="sm" />
                </button>
                <button
                  type="button"
                  onClick={() => onMove(index, 1)}
                  disabled={index === photos.length - 1}
                  aria-label="Sposta foto a destra"
                  className={`bg-surface text-foreground disabled:opacity-30 ${iconButtonClasses}`}
                >
                  <Icon icon={ChevronRight} size="sm" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <div>
        <FilePicker
          icon={ImagePlus}
          label="Aggiungi foto"
          accept="image/*"
          multiple
          onFiles={(files, input) => {
            onAdd(files);
            input.value = "";
          }}
        />
      </div>
    </FormSection>
  );
}
