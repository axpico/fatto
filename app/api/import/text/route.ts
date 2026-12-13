import { z } from "zod";
import { parseImportRequest } from "@/lib/importRoute";
import { extractRecipe } from "@/lib/ai/extractRecipe";
import { AiTaskError } from "@/lib/ai/runAiTask";
import { streamNdjson, writeExtractionError } from "@/lib/ndjson";

const bodySchema = z.object({ text: z.string().min(1).max(20000) });

// Risposta NDJSON in streaming, stesso pattern di app/api/import/link/route.ts: una riga
// { stage } per avanzamento, poi una riga finale { done: true, ...ricetta } o { done: true, error }.
export async function POST(request: Request) {
  const { data, error } = await parseImportRequest(request, bodySchema, "Testo non valido");
  if (error) return error;

  return streamNdjson(request.signal, async (write) => {
    try {
      write({ stage: "Estraendo ricetta..." });
      const { recipe, provider } = await extractRecipe(data.text);
      write({ done: true, ...recipe, photoUrl: null, provider });
    } catch (err) {
      writeExtractionError(write, err, AiTaskError);
    }
  });
}
