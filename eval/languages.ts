/**
 * Runs the review once on the unseen Hindi and Telugu requests. Run: npm run eval:languages
 * The labels come from the plan each request was written from. See make-language-set.ts.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { finalize, type RawPoint } from "../lib/finalize";
import { askModel } from "../lib/providers";
import { REVIEW_PROMPT, reviewSchema } from "../lib/providers/schema";
import { locate, overlaps } from "../lib/quote";
import { readByRules } from "../lib/rules";
import type { Message, Point, ProjectType } from "../lib/types";

const dir = import.meta.dirname;
interface Item { id: string; form: string; deadline: "exact" | "soft" | "none"; content: string; pages: string; undecided: string | null; vague: boolean; text: string; phrases: Record<string, string> }
const { items, writer } = JSON.parse(readFileSync(join(dir, "language-set.json"), "utf8")) as { items: Item[]; writer: string };
const msg = (t: string): Message[] => [{ id: "m1", role: "client", text: t, round: 0 }];
export const CHECKS = ["deadline", "content", "pages", "undecided", "vague"] as const;
type Check = (typeof CHECKS)[number];

/** Every check compares the finished labels, after the rules, with the plan. */
function check(x: Item, points: Point[]) {
  const has = (topic: string, status: string) => points.some((p) => p.topic === topic && p.status === status);
  const touching = (phrase: string) => { const q = locate(phrase, msg(x.text)[0]); return q ? points.filter((p) => p.quote && overlaps(p.quote, q)) : []; };
  const deadline = has("deadline", "confirmed") ? "exact" : has("deadline", "unclear") ? "soft" : "none";
  const out: Partial<Record<Check, { ok: boolean; got: string; want: string }>> = {
    deadline: { ok: deadline === x.deadline, got: deadline, want: x.deadline },
    content: { ok: has("content", "confirmed") === (x.content !== "none"), got: has("content", "confirmed") ? "stated" : "missing", want: x.content !== "none" ? "stated" : "missing" },
    pages: { ok: has("pages", "confirmed") === (x.pages !== "none"), got: has("pages", "confirmed") ? "stated" : "missing", want: x.pages !== "none" ? "stated" : "missing" },
  };
  if (x.undecided) { const t = touching(x.phrases.undecided).filter((p) => p.status !== "missing"); const open = t.some((p) => p.status === "unclear") && !t.some((p) => p.status === "confirmed"); out.undecided = { ok: open, got: open ? "unclear" : t.length ? "confirmed" : "not found", want: "unclear" }; }
  if (x.vague) { const open = touching(x.phrases.vague).some((p) => p.status === "unclear"); out.vague = { ok: open, got: open ? "unclear" : "not flagged", want: "unclear" }; }
  return out;
}

const cacheFile = join(dir, "cache", `languages-${createHash("sha256").update((process.env.GEMINI_MODEL ?? "") + REVIEW_PROMPT).digest("hex").slice(0, 12)}.json`);
mkdirSync(join(dir, "cache"), { recursive: true });
const answers: Record<string, { projectType: ProjectType; points: RawPoint[] }> = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, "utf8")) : {};
const queue = items.filter((x) => !answers[x.id]);
let next = 0;
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let x = queue.shift(); x; x = queue.shift()) {
    const wait = Math.max(0, next - Date.now());
    next = Date.now() + wait + 5500;
    await new Promise((done) => setTimeout(done, wait));
    const read = await askModel(REVIEW_PROMPT, { messages: [{ id: "m1", role: "client", text: x.text }] }, reviewSchema);
    if (read) { answers[x.id] = read; writeFileSync(cacheFile, JSON.stringify(answers)); }
  }
}));

function score(read: (x: Item) => { projectType: ProjectType; points: RawPoint[] } | undefined) {
  const checks = Object.fromEntries(CHECKS.map((c) => [c, { correct: 0, total: 0 }])) as Record<Check, { correct: number; total: number }>;
  const forms: Record<string, { correct: number; total: number }> = {};
  const mistakes: { id: string; form: string; check: Check; got: string; want: string }[] = [];
  let requests = 0;
  for (const x of items) {
    const r = read(x);
    if (!r) continue;
    requests++;
    for (const [c, v] of Object.entries(check(x, finalize(r.points, msg(x.text), r.projectType).points)) as [Check, { ok: boolean; got: string; want: string }][]) {
      const f = (forms[x.form] ??= { correct: 0, total: 0 });
      checks[c].total++; f.total++;
      if (v.ok) { checks[c].correct++; f.correct++; } else mistakes.push({ id: x.id, form: x.form, check: c, got: v.got, want: v.want });
    }
  }
  return { requests, checks, forms, mistakes };
}
const out = { date: new Date().toISOString().slice(0, 10), writer, model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite", total: items.length, reviewed: score((x) => answers[x.id]), rules: score((x) => readByRules(msg(x.text))) };
// Only the first run is unseen, so only that one is kept and published.
const firstRun = join(dir, "language-first-run.json");
if (!existsSync(firstRun)) writeFileSync(firstRun, JSON.stringify(out, null, 1) + "\n");
else console.log("The published first run is kept. These numbers are for checking only:");
for (const k of ["reviewed", "rules"] as const) console.log(k, out[k].requests, "requests", CHECKS.map((c) => `${c} ${out[k].checks[c].correct}/${out[k].checks[c].total}`).join(", "), "|", Object.entries(out[k].forms).map(([f, v]) => `${f} ${v.correct}/${v.total}`).join(", "));
