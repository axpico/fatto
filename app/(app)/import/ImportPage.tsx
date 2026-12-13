"use client";

import { useState } from "react";
import type { RecipeFormData } from "@/components/RecipeForm";
import { detectVideoPlatform } from "@/lib/videoPlatforms";
import { Link2, ScanText, Type } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { Tapparella } from "@/components/icons";
import { Tabs } from "@/components/ui/Tabs";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import type { Duplicate } from "@/components/import/importClient";
import { useImportRunner } from "@/components/import/useImportRunner";
import { ImportProgress } from "@/components/import/ImportProgress";
import { LinkPanel } from "@/components/import/LinkPanel";
import { FilePanel } from "@/components/import/FilePanel";
import { TextPanel } from "@/components/import/TextPanel";
import { ReviewStep } from "@/components/import/ReviewStep";

const IMPORT_TABS = [
  { value: "link", label: "Link o video", icon: Link2 },
  { value: "file", label: "Screenshot/PDF", icon: ScanText },
  { value: "text", label: "Testo", icon: Type },
];

type Review = { extracted: Partial<RecipeFormData> | null; manual: Partial<RecipeFormData> | null; provider: string | null; warnings: string[] };

export function ImportPage({ sharedUrl, sharedText }: { sharedUrl: string; sharedText: string }) {
  const [activeTab, setActiveTab] = useState(!sharedUrl && sharedText ? "text" : "link");
  const [url, setUrl] = useState(sharedUrl);
  const [videoNotes, setVideoNotes] = useState("");
  const [pastedText, setPastedText] = useState(sharedUrl ? "" : sharedText);
  const [duplicate, setDuplicate] = useState<Duplicate | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const runner = useImportRunner((extracted, provider, warnings) => setReview({ extracted, manual: null, provider, warnings }));
  const { loading, error, setError } = runner;

  const videoPlatform = detectVideoPlatform(url);

  function startManual() {
    // carry over what the user already gave us instead of an empty form
    const trimmedUrl = url.trim();
    let manual: Partial<RecipeFormData> = {};
    if (activeTab === "link" && trimmedUrl) {
      manual = videoPlatform ? { sourceUrl: trimmedUrl, videoUrl: trimmedUrl } : { sourceUrl: trimmedUrl };
    } else if (activeTab === "text" && pastedText.trim()) {
      manual = { description: pastedText.trim() };
    }
    setReview({ extracted: null, manual, provider: null, warnings: [] });
  }

  if (review) {
    return <ReviewStep {...review} onBack={() => { setReview(null); setError(null); }} />;
  }

  // the stage lines only show under the active source; other tabs are disabled while loading
  const progressFor = (tab: string) =>
    loading && activeTab === tab ? <ImportProgress stages={runner.stages} stageIndex={runner.stageIndex} onCancel={runner.cancel} /> : null;

  return (
    <div>
      <header className="hour-block">
        <div className="page-shell py-6 sm:py-8">
          <h1 className="page-title flex items-center gap-3">
            <Icon icon={Tapparella} size="lg" />
            Importa
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6">Da un sito, un video Instagram/YouTube/TikTok, uno screenshot o un testo. La rivedi prima di salvarla.</p>
        </div>
      </header>
      <div className="page-shell space-y-6">
        {error && (
          <ErrorBanner className="space-y-2">
            <p>{error}</p>
            <button type="button" onClick={startManual} className="font-medium underline">
              Inserisci manualmente
            </button>
          </ErrorBanner>
        )}

        <Tabs
          tabs={IMPORT_TABS.map((tab) => ({ ...tab, disabled: loading && tab.value !== activeTab }))}
          value={activeTab}
          onChange={setActiveTab}
          aria-label="Metodo di importazione"
        />

        <div role="tabpanel" id="panel-link" aria-labelledby="tab-link" hidden={activeTab !== "link"}>
          <LinkPanel
            url={url}
            onUrlChange={setUrl}
            notes={videoNotes}
            onNotesChange={setVideoNotes}
            platform={videoPlatform}
            duplicate={duplicate}
            onDuplicateChange={setDuplicate}
            autoFocus={!sharedUrl}
            loading={loading}
            setLoading={runner.setLoading}
            run={(...args) => { setDuplicate(null); return runner.run(...args); }}
            onError={setError}
            progress={progressFor("link")}
          />
        </div>
        <div role="tabpanel" id="panel-file" aria-labelledby="tab-file" hidden={activeTab !== "file"}>
          <FilePanel loading={loading} run={runner.run} onError={setError} progress={progressFor("file")} />
        </div>
        <div role="tabpanel" id="panel-text" aria-labelledby="tab-text" hidden={activeTab !== "text"}>
          <TextPanel text={pastedText} onTextChange={setPastedText} loading={loading} run={runner.run} progress={progressFor("text")} />
        </div>

        <button type="button" onClick={startManual} className="text-sm text-muted-foreground underline hover:text-foreground">
          Oppure inserisci la ricetta manualmente
        </button>
      </div>
    </div>
  );
}
