/**
 * Compares reviews with 30 labelled public requests. Run: npm run eval
 * Post text is downloaded to eval/cache, which is not committed. Only counts and ids are saved.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { z } from "zod";
import { finalize } from "../lib/finalize";
import { maskPrivate } from "../lib/parse";
import { askModel } from "../lib/providers";
import { REVIEW_PROMPT, reviewSchema } from "../lib/providers/schema";
import { locate } from "../lib/quote";
import { readByRules } from "../lib/rules";
import type { Message, Point } from "../lib/types";

const FIELDS = ["deadline", "content", "pages", "acceptance"] as const;
type Field = (typeof FIELDS)[number];
type Label = { id: number } & Record<Field, boolean>;
const dir = import.meta.dirname;
const labels: Label[] = JSON.parse(readFileSync(join(dir, "labels.json"), "utf8"));
const cacheFile = join(dir, "cache", "posts.json");
mkdirSync(join(dir, "cache"), { recursive: true });

async function posts(): Promise<Record<string, string>> {
  if (existsSync(cacheFile)) return JSON.parse(readFileSync(cacheFile, "utf8"));
  const url = `https://www.freelancer.com/api/projects/0.1/projects/?${labels.map((l) => `projects[]=${l.id}`).join("&")}&full_description=true`;
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Could not download the posts: ${res.status}`);
  const list = (await res.json()).result.projects as { id: number; title: string; description: string }[];
  const out = Object.fromEntries(list.map((p) => [p.id, `${p.title}\n${p.description}`]));
  writeFileSync(cacheFile, JSON.stringify(out));
  return out;
}

const blank = () => ({ correct: 0, missedDetail: 0, falseConfirmed: 0 });
function score(all: { label: Label; points: Point[]; text: string }[]) {
  const fields = Object.fromEntries(FIELDS.map((f) => [f, blank()])) as Record<Field, ReturnType<typeof blank>>;
  let confirmed = 0, quotesFound = 0;
  const mistakes: { id: number; field: Field; kind: "missed" | "false" }[] = [];
  for (const { label, points, text } of all) {
    for (const p of points.filter((x) => x.status === "confirmed")) {
      confirmed++;
      if (p.quote && locate(p.quote.text, { id: "m1", role: "client", text, round: 0 })) quotesFound++;
    }
    for (const f of FIELDS) {
      const got = points.some((p) => p.topic === f && p.status === "confirmed");
      if (got === label[f]) fields[f].correct++;
      else { fields[f][got ? "falseConfirmed" : "missedDetail"]++; mistakes.push({ id: label.id, field: f, kind: got ? "false" : "missed" }); }
    }
  }
  return { posts: all.length, fields, confirmed, quotesFound, mistakes };
}

const text = await posts();
const rows = labels.filter((l) => text[l.id]).map((label) => ({ label, text: maskPrivate(text[label.id]).text }));
const msg = (t: string): Message[] => [{ id: "m1", role: "client", text: t, round: 0 }];

const rules = rows.map((r) => { const read = readByRules(msg(r.text)); return { ...r, points: finalize(read.points, msg(r.text), read.projectType).points }; });

const name = process.env.ANTHROPIC_API_KEY ? process.env.ANTHROPIC_MODEL || "claude-haiku-5-5" : process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
// Answers are kept per model and prompt, so a run stopped by a rate limit can be continued.
const answerFile = join(dir, "cache", `answers-${createHash("sha256").update(name + REVIEW_PROMPT).digest("hex").slice(0, 12)}.json`);
const answers: Record<string, { read: z.infer<typeof reviewSchema>; ms: number }> = existsSync(answerFile) ? JSON.parse(readFileSync(answerFile, "utf8")) : {};
const queue = rows.filter((r) => !answers[r.label.id]);
// Free model tiers allow only a few calls a minute, so calls start several seconds apart.
let next = 0;
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let r = queue.shift(); r; r = queue.shift()) {
    const wait = Math.max(0, next - Date.now());
    next = Date.now() + wait + 5500;
    await new Promise((done) => setTimeout(done, wait));
    const t0 = performance.now();
    const read = await askModel(REVIEW_PROMPT, { messages: [{ id: "m1", role: "client", text: r.text }] }, reviewSchema);
    if (read) answers[r.label.id] = { read, ms: performance.now() - t0 };
  }
}));
writeFileSync(answerFile, JSON.stringify(answers));

let rejected = 0;
const model = rows.filter((r) => answers[r.label.id]).map((r) => {
  const { read } = answers[r.label.id];
  const f = finalize(read.points, msg(r.text), read.projectType);
  rejected += f.rejectedQuotes;
  return { ...r, points: f.points };
});
const failed = rows.length - model.length;
const times = Object.values(answers).map((x) => x.ms);
if (process.argv.includes("--show")) for (const m of model) for (const f of FIELDS) {
  const p = m.points.filter((x) => x.topic === f && x.status === "confirmed");
  if (!!p.length !== m.label[f]) console.log(m.label.id, f, m.label[f] ? "LABEL stated" : "LABEL missing", JSON.stringify(p.map((x) => x.quote?.text)));
}
times.sort((a, b) => a - b);
const out = {
  date: new Date().toISOString().slice(0, 10), total: labels.length,
  baseline: Object.fromEntries(FIELDS.map((f) => [f, rows.filter((r) => !r.label[f]).length])),
  rules: score(rules),
  model: model.length ? { name, failed, rejectedQuotes: rejected, medianSeconds: +(times[times.length >> 1] / 1000).toFixed(1), ...score(model) } : null,
};
writeFileSync(join(dir, "results.json"), JSON.stringify(out, null, 1) + "\n");
const line = (s: ReturnType<typeof score>) => FIELDS.map((f) => `${f} ${s.fields[f].correct}/${s.posts} (missed ${s.fields[f].missedDetail}, false ${s.fields[f].falseConfirmed})`).join("; ");
console.log("rules:", line(out.rules));
if (out.model) console.log(`${name}:`, line(out.model), `| failed ${failed}, quotes rejected ${rejected}, median ${out.model.medianSeconds}s`);
