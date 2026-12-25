import { finalize } from "@/lib/finalize";
import { guard, reviewBody } from "@/lib/guard";
import { activeEngine, askModel } from "@/lib/providers";
import { REVIEW_PROMPT, reviewSchema } from "@/lib/providers/schema";
import { readByRules } from "@/lib/rules";
import type { ReviewResult } from "@/lib/types";

export const maxDuration = 40;

export async function POST(req: Request) {
  const g = await guard(req, reviewBody);
  if ("error" in g) return g.error;
  const { messages } = g.data;
  const found = await askModel(REVIEW_PROMPT, { messages: messages.map(({ id, role, text }) => ({ id, role, text })) }, reviewSchema);
  const engine = activeEngine();
  const read = found ?? readByRules(messages);
  const result: ReviewResult = {
    projectType: read.projectType, ...finalize(read.points, messages, read.projectType), engine: found ? engine : "rules",
    ...(!found && engine !== "rules" ? { notice: "The language model did not answer, so the built-in reader was used. It finds less. You can run the review again later." } : {}),
  };
  return Response.json(result, { headers: { "cache-control": "no-store" } });
}
