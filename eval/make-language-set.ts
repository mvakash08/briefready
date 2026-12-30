/**
 * Writes the unseen language test set. Run once: npx tsx --env-file=.env.local eval/make-language-set.ts
 * A fixed random plan decides what each request states, so the labels exist before the text does.
 * A larger model than the one under test then writes each request from its plan.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { toJsonSchema } from "../lib/providers/schema";

let seed = 20261231;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
const FORMS = ["Hindi in Devanagari script", "Hindi typed in English letters", "Telugu in Telugu script", "Telugu typed in English letters"] as const;
const JOBS = ["tiffin service", "saree shop", "driving school", "yoga studio", "hardware store", "wedding photographer", "dental clinic", "coaching institute", "travel agency", "bakery", "gym", "real estate agent", "mobile repair shop", "village school", "organic farm", "beauty parlour", "event decorator", "book shop"];
const OPTIONS = ["online payment", "live chat", "a blog", "a second language", "a booking form", "customer reviews", "a video on the home page", "home delivery tracking"];

const plan = Array.from({ length: 36 }, (_, i) => ({
  id: `L${String(i + 1).padStart(2, "0")}`, form: FORMS[i % 4], business: JOBS[(i * 7) % JOBS.length],
  deadline: pick(["exact", "soft", "none"] as const), content: pick(["client", "builder", "none"] as const),
  pages: pick(["count", "names", "none"] as const), undecided: rand() < 0.6 ? pick(OPTIONS) : null, vague: rand() < 0.6,
}));

const PROMPT = `You write realistic WhatsApp messages in which a small business owner in India asks a freelancer for a website. You are given plans as JSON. Write one request per plan, in the exact language and script of "form". Everyday English loan words are natural. In a script such as Telugu script, write them in that script or in English letters, as people do. Vary length (2 to 6 sentences), tone, spelling and word order. Do not use the same phrases again and again.
What each request must contain:
- deadline "exact": a calendar date or a counted period. "soft": a festival, event or urgency without a date. "none": say nothing at all about time.
- content "client": the client supplies photos, text or logo. "builder": the freelancer must write or arrange them. "none": say nothing about who supplies them.
- pages "count": a number of pages. "names": names of pages, with the word page or its equivalent. "none": mention no pages, page names or page count.
- undecided: mention that feature as clearly not decided yet. null: mention nothing undecided.
- vague true: include a vague word about how it should look. false: no words about looks.
Also add one or two firm, ordinary details that fit the business. Never mention something the plan marks "none", null or false.
Return for each: id, text, and phrases: the exact words copied from text that carry deadline, content, pages, undecided and vague, or "" when absent.`;
const schema = z.object({ requests: z.array(z.object({ id: z.string(), text: z.string(), phrases: z.object({ deadline: z.string(), content: z.string(), pages: z.string(), undecided: z.string(), vague: z.string() }) })) });

const model = process.env.WRITER_MODEL || "gemini-3.5-flash";
const written: z.infer<typeof schema>["requests"] = [];
await Promise.all([0, 9, 18, 27].map(async (from) => {
  const call = () => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: PROMPT }] }, contents: [{ role: "user", parts: [{ text: JSON.stringify(plan.slice(from, from + 9)) }] }], generationConfig: { temperature: 1, responseMimeType: "application/json", responseJsonSchema: toJsonSchema(schema) } }),
  });
  let res = await call();
  for (let i = 0; i < 6 && (res.status === 503 || res.status === 429); i++) { await new Promise((r) => setTimeout(r, 15_000)); res = await call(); }
  if (!res.ok) throw new Error(`writer ${res.status} ${(await res.text()).slice(0, 200)}`);
  const body = await res.json();
  written.push(...schema.parse(JSON.parse(body.candidates[0].content.parts.filter((p: { thought?: boolean }) => !p.thought).map((p: { text: string }) => p.text).join(""))).requests);
}));
const items = plan.map((p) => ({ ...p, ...written.find((w) => w.id === p.id)! }));
for (const x of items) for (const [k, v] of Object.entries(x.phrases)) {
  const planned = k === "undecided" || k === "vague" ? !!x[k] : x[k as "deadline"] !== "none";
  if (planned !== !!v || (v && !x.text.includes(v))) console.log("check", x.id, k, JSON.stringify(v));
}
writeFileSync(join(import.meta.dirname, "language-set.json"), JSON.stringify({ writer: model, items }, null, 1) + "\n");
console.log(items.length, "requests written by", model);
