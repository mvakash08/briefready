import { z } from "zod";
import { MAX_CHARS, PROJECT_TYPES, TOPICS } from "./types";

export const messageSchema = z.object({ id: z.string().max(40), role: z.enum(["client", "builder"]), text: z.string().min(1).max(MAX_CHARS), round: z.number().int().min(0).max(50) });
const messages = z.array(messageSchema).min(1).max(400).refine((m) => m.reduce((n, x) => n + x.text.length, 0) <= MAX_CHARS, "too long");
export const reviewBody = z.object({ messages });
export const replyBody = z.object({
  messages, projectType: z.enum(PROJECT_TYPES),
  open: z.array(z.object({ id: z.string().max(80), topic: z.enum(TOPICS), question: z.string().max(600) })).max(60),
  points: z.array(z.object({ id: z.string().max(80), topic: z.enum(TOPICS), text: z.string().max(MAX_CHARS) })).max(120).default([]),
});

const hits = new Map<string, number[]>();
const WINDOW = 60_000;

/** Best effort on serverless hosts, where each instance keeps its own count. */
export function allowed(ip: string, limit = Number(process.env.RATE_LIMIT) || 12, now = Date.now()) {
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  if (recent.length >= limit) return false;
  hits.set(ip, [...recent, now]);
  return true;
}

export async function guard<T>(req: Request, schema: z.ZodType<T>): Promise<{ data: T } | { error: Response }> {
  const fail = (status: number, error: string) => ({ error: Response.json({ error }, { status }) });
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail(403, "This request came from another site.");
  if (!allowed(req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local")) return fail(429, "Too many reviews in a short time. Wait a minute, then try again.");
  const raw = await req.text();
  if (raw.length > MAX_CHARS * 8) return fail(413, "This request is too long. Paste only the messages about this project.");
  try { return { data: schema.parse(JSON.parse(raw)) }; } catch { return fail(400, "The request could not be read. Check the text and try again."); }
}
