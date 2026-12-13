import Link from "next/link";
import { ClipboardPaste } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { extractFirstUrl, type VideoPlatform } from "@/lib/videoPlatforms";
import { findDuplicate, LINK_STAGES, VIDEO_STAGES, type Duplicate } from "./importClient";
import { VideoPanel } from "./VideoPanel";
import type { RunImport } from "./useImportRunner";

export function LinkPanel({
  url,
  onUrlChange,
  notes,
  onNotesChange,
  platform,
  duplicate,
  onDuplicateChange,
  autoFocus,
  loading,
  setLoading,
  run,
  onError,
  progress,
}: {
  url: string;
  onUrlChange: (url: string) => void;
  notes: string;
  onNotesChange: (notes: string) => void;
  platform: VideoPlatform | null;
  duplicate: Duplicate | null;
  onDuplicateChange: (dup: Duplicate | null) => void;
  autoFocus: boolean;
  loading: boolean;
  setLoading: (loading: boolean) => void;
  run: RunImport;
  onError: (message: string) => void;
  progress: React.ReactNode;
}) {
  async function importLink(skipDuplicateCheck = false) {
    if (loading) return;
    const target = url.trim();
    if (!skipDuplicateCheck) {
      // loading already during the check: a double tap must not start two imports
      setLoading(true);
      const dup = await findDuplicate(target);
      if (dup) {
        onDuplicateChange(dup);
        setLoading(false);
        return;
      }
    }
    if (platform) {
      await run(
        "/api/import/video",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: target, notes: notes || undefined, platform }),
        },
        VIDEO_STAGES,
        { url: target, isVideo: true },
      );
    } else {
      await run(
        "/api/import/link",
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: target }) },
        LINK_STAGES,
        { url: target },
      );
    }
  }

  async function pasteUrl() {
    try {
      const text = await navigator.clipboard.readText();
      onUrlChange(extractFirstUrl(text) ?? text.trim());
      onDuplicateChange(null);
    } catch {
      onError("Non riesco a leggere gli appunti: incolla il link a mano.");
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        importLink();
      }}
      className="space-y-3"
    >
      <div className="flex gap-2">
        <Input
          type="url"
          required
          autoFocus={autoFocus}
          enterKeyHint="go"
          placeholder="https://..."
          aria-label="URL della ricetta o del video"
          value={url}
          onChange={(e) => {
            onUrlChange(e.target.value);
            onDuplicateChange(null);
          }}
        />
        <Button type="button" variant="secondary" onClick={pasteUrl} aria-label="Incolla dagli appunti" className="shrink-0">
          <Icon icon={ClipboardPaste} size="sm" />
          <span className="hidden sm:inline">Incolla</span>
        </Button>
      </div>
      {platform && <VideoPanel platform={platform} notes={notes} onNotesChange={onNotesChange} />}
      {duplicate && (
        <ErrorBanner variant="warning" className="space-y-2">
          <p>
            Hai già salvato questa ricetta: <strong>{duplicate.title}</strong>
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href={`/recipes/${duplicate.id}`} className="font-medium underline">
              Apri ricetta
            </Link>
            <button type="button" onClick={() => importLink(true)} disabled={loading} className="font-medium underline disabled:opacity-50">
              Importa comunque
            </button>
          </div>
        </ErrorBanner>
      )}
      <Button type="submit" disabled={loading} className="w-full">
        {loading ? <Spinner /> : platform ? "Importa dal video" : "Importa"}
      </Button>
      {progress}
    </form>
  );
}
