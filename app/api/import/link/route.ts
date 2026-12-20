import { z } from "zod";
import { parseImportRequest } from "@/lib/importRoute";
import { AiTaskError } from "@/lib/ai/runAiTask";
import { streamNdjson, writeExtractionError } from "@/lib/ndjson";
import { importFromLink, ImportFetchError } from "@/lib/services/recipes";

const bodySchema = z.object({ url: z.string().url().max(2000) });

// Risposta NDJSON in streaming, stesso pattern di app/api/import/video/route.ts: una riga
// { stage } per avanzamento, poi una riga finale { done: true, ...ricetta } o { done: true, error }.
export async function POST(request: Request) {
  const { data, error } = await parseImportRequest(request, bodySchema, "Link non valido");
  if (error) return error;
  if (!/^https?:\/\//i.test(data.url)) {
    return Response.json({ error: "Link non valido" }, { status: 400 });
  }

  return streamNdjson(request.signal, async (write, signal) => {
    try {
      const recipe = await importFromLink(data.url, (stage) => write({ stage }), signal);
      write({ done: true, ...recipe });
    } catch (err) {
      if (err instanceof ImportFetchError) write({ done: true, error: err.message });
      else writeExtractionError(write, err, AiTaskError);
    }
  });
}
