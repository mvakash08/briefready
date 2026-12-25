import { guard, replyBody } from "@/lib/guard";
import { activeEngine, askModel } from "@/lib/providers";
import { ANSWER_PROMPT, answerSchema } from "@/lib/providers/schema";
import { answersByRules } from "@/lib/rules";

export const maxDuration = 40;

export async function POST(req: Request) {
  const g = await guard(req, replyBody);
  if ("error" in g) return g.error;
  const { messages, open } = g.data;
  const found = await askModel(ANSWER_PROMPT, { open: open.map(({ id, question }, i) => ({ id, number: i + 1, question })), reply: messages.map(({ role, text }) => ({ role, text })) }, answerSchema);
  return Response.json({ answers: found?.answers ?? answersByRules(open, messages), engine: found ? activeEngine() : "rules" }, { headers: { "cache-control": "no-store" } });
}
