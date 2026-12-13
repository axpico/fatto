import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { TEXT_STAGES } from "./importClient";
import type { RunImport } from "./useImportRunner";

export function TextPanel({
  text,
  onTextChange,
  loading,
  run,
  progress,
}: {
  text: string;
  onTextChange: (text: string) => void;
  loading: boolean;
  run: RunImport;
  progress: React.ReactNode;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(
          "/api/import/text",
          { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) },
          TEXT_STAGES,
        );
      }}
      className="space-y-3"
    >
      <Textarea
        required
        placeholder="Incolla qui il testo della ricetta..."
        aria-label="Testo della ricetta"
        value={text}
        onChange={(e) => onTextChange(e.target.value)}
        rows={10}
      />
      <Button type="submit" disabled={loading} className="w-full">
        {loading ? <Spinner /> : "Importa"}
      </Button>
      {progress}
    </form>
  );
}
