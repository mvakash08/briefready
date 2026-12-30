import { needsFor } from "./checklist";
import { locateAny, locateShortened, overlaps } from "./quote";
import { agrees, declines, findVague, hasExactTime, isHedged } from "./wording";
import type { Message, Point, ProjectType, Quote, Topic } from "./types";

/** What a reader (model or rules) may propose. Nothing here is trusted yet. */
export interface RawPoint { topic: Topic; text: string; quote: string; messageId: string; status: "confirmed" | "unclear"; reason: string; agreementQuote: string }

const digits = (t: string) => t.match(/\d+/g) ?? [];

/** Applies the product's rules. A point leaves here Confirmed only if every rule passes. */
export function judge(raw: RawPoint, messages: Message[], id: string): { point: Point; rejected: boolean } {
  const quote = locateAny(raw.quote, messages, raw.messageId);
  const base: Point = { id, topic: raw.topic, text: raw.text.trim() || raw.quote, status: raw.status, reason: raw.status === "unclear" ? raw.reason.trim() || undefined : undefined };
  const open = (reason: string, kind: Point["kind"], extra: Partial<Point> = {}) => ({ point: { ...base, status: "unclear" as const, reason, kind, ...extra }, rejected: !quote });

  if (!quote) {
    const near = locateShortened(raw.quote, messages);
    if (near) {
      const ours = messages.find((m) => m.id === near.messageId)!.role === "builder";
      return open(ours ? "You suggested this. The client has not agreed to it." : "The review left out some of these words, so check this point yourself.", ours ? "suggestion" : "shortened", { quote: near, text: near.text });
    }
  }
  if (!quote) return open("No matching words were found in the request, so this cannot be confirmed.", "check");
  base.quote = quote;

  const said = messages.find((m) => m.id === quote.messageId)!;
  let evidence = quote.text;
  if (said.role === "builder") {
    const later = messages.slice(messages.indexOf(said) + 1).filter((m) => m.role === "client");
    const agreement = raw.agreementQuote ? locateAny(raw.agreementQuote, later) : undefined;
    if (!agreement) return open("You suggested this. The client has not agreed to it.", "suggestion");
    base.agreement = agreement;
    if (!agrees(agreement.text) && (isHedged(agreement.text) || raw.status !== "confirmed")) return open("You suggested this, and the client's answer leaves it open.", "suggestion");
    // A refusal is a settled fact too, but the opposite one.
    if (declines(agreement.text) && !isHedged(agreement.text)) return { point: { ...base, status: "confirmed", topic: "constraint", reason: undefined, text: /^(?:no|not|without)\b/i.test(base.text) ? base.text : `Not included: ${base.text}` }, rejected: false };
    evidence += " " + agreement.text;
  }

  // A number that the quoted words do not contain was added by the reader.
  const known = new Set(digits(evidence));
  if (digits(base.text).some((d) => !known.has(d))) base.text = quote.text;

  if (isHedged(evidence)) return open("The client has not decided yet.", "check");
  if (raw.topic === "deadline" && !hasExactTime(evidence)) return open("No exact date is given.", "date");
  if (raw.topic === "design" && findVague(quote.text).some((v) => v.kind === "style")) return open("People can read this word differently.", "style");
  if (findVague(quote.text).some((v) => v.kind === "check")) return open("This wording does not say how much or how many.", "check");
  if (raw.status === "unclear") return { point: { ...base, kind: "check" }, rejected: false };
  return { point: base, rejected: false };
}

/** Adds a point for every vague word no other open point already covers. */
function vaguePoints(messages: Message[], points: Point[]): Point[] {
  const out: Point[] = [];
  for (const m of messages.filter((x) => x.role === "client")) {
    for (const v of findVague(m.text)) {
      const quote: Quote = { messageId: m.id, start: v.start, end: v.end, text: v.text };
      const covered = [...points, ...out].some((p) => p.status === "unclear" && p.kind !== "shortened" && p.quote && overlaps(p.quote, quote));
      const repeated = out.some((p) => p.quote!.text.toLowerCase() === v.text.toLowerCase());
      if (covered || repeated) continue;
      out.push({
        id: `v-${m.id}-${v.start}`, status: "unclear", quote, kind: v.kind,
        topic: v.kind === "style" ? "design" : v.kind === "date" ? "deadline" : "features",
        text: v.text[0].toUpperCase() + v.text.slice(1),
        reason: v.kind === "style" ? "People can read this word differently." : v.kind === "date" ? "No exact date is given." : "This wording does not say how much or how many.",
      });
    }
  }
  return out;
}

export function missingPoints(points: Point[], type: ProjectType): Point[] {
  return needsFor(type).filter((n) => !points.some((p) => p.topic === n.topic && p.status !== "missing"))
    .map((n) => ({ id: `m-${n.topic}`, topic: n.topic, text: n.label, status: "missing" as const }));
}

export function finalize(raw: RawPoint[], messages: Message[], type: ProjectType, prefix = "p") {
  let rejectedQuotes = 0;
  const points: Point[] = [];
  raw.slice(0, 60).forEach((r, i) => {
    const { point, rejected } = judge(r, messages, `${prefix}${i + 1}`);
    if (rejected) rejectedQuotes++;
    const same = points.find((p) => p.topic === point.topic && p.status === point.status && p.quote && point.quote && p.quote.messageId === point.quote.messageId && p.quote.start === point.quote.start && p.quote.end === point.quote.end);
    // One sentence split into several points: keep one, in the full original words, so nothing is lost.
    if (same) { if (same.text.toLowerCase() !== point.text.toLowerCase()) same.text = same.quote!.text; return; }
    if (!points.some((p) => p.topic === point.topic && p.text.toLowerCase() === point.text.toLowerCase())) points.push(point);
  });
  const all = [...points, ...vaguePoints(messages, points)];
  return { points: [...all, ...missingPoints(all, type)], rejectedQuotes };
}
