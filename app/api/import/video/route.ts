import { z } from "zod";
import { parseImportRequest } from "@/lib/importRoute";
import { importFromVideo, VideoImportError } from "@/lib/videoImport";
import { AiTaskError } from "@/lib/ai/runAiTask";
import { streamNdjson, writeExtractionError } from "@/lib/ndjson";

const bodySchema = z.object({
  url: z.string().url(),
  notes: z.string().max(5000).optional(),
  platform: z.enum(["instagram", "youtube", "tiktok"]),
});

// Risposta NDJSON in streaming: una riga { stage } per ogni avanzamento, poi una riga finale
// { done: true, ...ricetta } o { done: true, error }. Il client legge riga per riga per mostrare
// un'etichetta di caricamento aggiornata durante un'operazione che può durare diversi minuti.
export async function POST(request: Request) {
  const { data, error } = await parseImportRequest(request, bodySchema, "Link non valido");
  if (error) return error;

  return streamNdjson(request.signal, async (write, signal) => {
    try {
      const { recipe, provider, galleryFilenames, photoUrl, warnings } = await importFromVideo(
        data.url,
        data.notes,
        data.platform,
        (stage) => write({ stage }),
        signal,
      );
      write({ done: true, ...recipe, provider, galleryFilenames, photoUrl, warnings });
    } catch (err) {
      writeExtractionError(write, err, VideoImportError, AiTaskError);
    }
  });
}
