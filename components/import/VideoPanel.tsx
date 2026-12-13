import { Video } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { Textarea } from "@/components/ui/Textarea";
import type { VideoPlatform } from "@/lib/videoPlatforms";

export const VIDEO_PLATFORM_LABEL: Record<VideoPlatform, string> = {
  instagram: "Reel Instagram",
  youtube: "Video YouTube",
  tiktok: "Video TikTok",
};

/** Extra fields of the link source when the URL is a supported video platform. */
export function VideoPanel({
  platform,
  notes,
  onNotesChange,
}: {
  platform: VideoPlatform;
  notes: string;
  onNotesChange: (notes: string) => void;
}) {
  return (
    <>
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Icon icon={Video} size="sm" />
        {VIDEO_PLATFORM_LABEL[platform]}: trascriviamo l&apos;audio, può richiedere qualche minuto.
      </p>
      <Textarea
        placeholder="Note aggiuntive (facoltativo): ingredienti o passaggi che sai già dai commenti/descrizione"
        aria-label="Note aggiuntive"
        value={notes}
        onChange={(e) => onNotesChange(e.target.value)}
        rows={2}
      />
    </>
  );
}
