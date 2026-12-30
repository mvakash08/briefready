import { changesByRules } from "@/lib/changes";
import { guard, replyBody } from "@/lib/guard";
import { activeEngine, askModel } from "@/lib/providers";
import { ANSWER_PROMPT, answerSchema } from "@/lib/providers/schema";
import { answersByRules } from "@/lib/rules";

export const maxDuration = 40;

export async function POST(req: Request) {
  const g = await guard(req, replyBody);
  if ("error" in g) return g.error;
  const { messages, open, points } = g.data;
  const found = await askModel(ANSWER_PROMPT, { open: open.map(({ id, question }, i) => ({ id, number: i + 1, question })), brief: points, reply: messages.map(({ id, role, text }) => ({ id, role, text })) }, answerSchema);
  return Response.json({ answers: found?.answers ?? answersByRules(open, messages), changes: found?.changes ?? changesByRules(points, messages), engine: found ? activeEngine() : "rules" }, { headers: { "cache-control": "no-store" } });
}
