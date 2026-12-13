import { useState } from "react";
import { Upload, Check } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { FilePicker, FileChip } from "@/components/recipe-form/FilePicker";
import { MAX_UPLOAD_BYTES } from "@/lib/uploadLimits";
import { FILE_STAGES } from "./importClient";
import type { RunImport } from "./useImportRunner";

export function FilePanel({
  loading,
  run,
  onError,
  progress,
}: {
  loading: boolean;
  run: RunImport;
  onError: (message: string) => void;
  progress: React.ReactNode;
}) {
  const [fileName, setFileName] = useState<string | null>(null);

  function importFromFile(file: File) {
    if (file.size > MAX_UPLOAD_BYTES) {
      onError(`File troppo grande (max ${MAX_UPLOAD_BYTES / 1024 / 1024}MB)`);
      return;
    }
    const body = new FormData();
    body.set("file", file);
    run("/api/import/file", { method: "POST", body }, FILE_STAGES);
  }

  return (
    <div>
      <p className="mb-3 text-sm text-muted-foreground">Screenshot o PDF, max 8MB.</p>
      <FilePicker
        icon={Upload}
        label={fileName ? "Cambia file" : "Scegli un file"}
        ariaLabel="File ricetta"
        accept="image/*,application/pdf"
        disabled={loading}
        onFiles={(files, input) => {
          const file = files?.[0];
          input.value = "";
          if (file) {
            setFileName(file.name);
            importFromFile(file);
          }
        }}
        className="w-full"
      />
      {fileName && (
        <p className="mt-2 flex items-center gap-1.5">
          <Icon icon={Check} size="sm" className="text-hour-mark" />
          <FileChip name={fileName} />
        </p>
      )}
      {progress && <div className="mt-3 space-y-3">{progress}</div>}
    </div>
  );
}
