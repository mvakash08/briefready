import { judge } from "./finalize";
import { locateAny, overlaps } from "./quote";
import { hasAmount, isHedged, wrap } from "./wording";
import { TOPIC_LABEL, type Change, type ChangeKind, type Message, type Point, type Quote, type Topic } from "./types";
import { readByRules, sentences } from "./rules";

/** What a reader may propose about a later message. Nothing here is trusted yet. */
export interface RawChange { kind: ChangeKind; pointId: string; topic: Topic; text: string; quote: string; messageId: string; agreementQuote: string }

/** Topics where a brief can hold only one answer, so a second answer is a conflict. */
const SINGLE = new Set<Topic>(["goal", "deadline", "budget"]);
const CUE = wrap("instead|change|changed|make (?:it|that|them)|actually|no longer|rather|update|switch|increase|reduce|extend|move|shift|postpone|sorry|correction|not \\w+ but|ki jagah|ke bajaye|badal\\w*|badh?a\\w*|kam kar\\w*|ab|badulu|mar(?:ch|ch?h)\\w*|penchandi|tagginch\\w*|ippudu|की जगह|के बजाय|बदल[\\u0900-\\u097F]*|बढ़ा[\\u0900-\\u097F]*|अब|బదులు|మార్చ[\\u0C00-\\u0C7F]*|పెంచ[\\u0C00-\\u0C7F]*|తగ్గించ[\\u0C00-\\u0C7F]*|ఇప్పుడు", "iu");
const ADDS = wrap("also|add|plus|one more|another|additionally|as well|aur ek|ek aur|bhi|jod\\w*|kuda|kooda|inko|inkoka|inkaa? oka|भी|और एक|एक और|जोड़[\\u0900-\\u097F]*|కూడా|ఇంకో|మరో|ఇంకొక", "iu");
const DROPS = wrap("remove|drop|skip|cancel|no need (?:of|for|to)|leave out|(?:do not|don['\\u2019]?t) (?:need|want|include|add)|not (?:needed|required)|nah?i+n? cha+hiye?|hata\\w*|nikal\\w*|zaroorat nah?i+n?|mat \\w+|va?dh?du|avasaram ledu|akk?ara?ledu|th?eesey\\w*|नहीं चाहिए|हटा[\\u0900-\\u097F]*|ज़रूरत नहीं|जरूरत नहीं|వద్దు|అవసరం లేదు|తీసేయ[\\u0C00-\\u0C7F]*", "iu");
const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
const digits = (t: string) => (t.match(/\p{Nd}+/gu) ?? []).join(" ");

/**
 * Compares a later message with what the brief already says. The client's words must be in the message.
 * Returns changes for the user to decide, and points that only fill a gap.
 */
export function findChanges(raw: RawChange[], points: Point[], reply: Message[], used: Quote[], round: number, at: string, corrected = false): { changes: Change[]; fills: Point[] } {
  const changes: Change[] = [], fills: Point[] = [];
  for (const [i, r] of raw.slice(0, 30).entries()) {
    const quote = locateAny(r.quote, reply, r.messageId);
    if (!quote || (!corrected && used.some((u) => overlaps(u, quote)))) continue;
    if (changes.some((c) => c.quote && overlaps(c.quote, quote) && (c.pointId ?? "") === r.pointId)) continue;
    const id = `c${round}-${i + 1}`;
    let before = points.find((p) => p.id === r.pointId && (corrected || p.status === "confirmed"));

    if (r.kind === "removed") {
      if (!before || reply.find((m) => m.id === quote.messageId)?.role !== "client") continue;
      changes.push({ id, kind: "removed", pointId: before.id, before, quote, at, round, state: "open", ...(isHedged(quote.text) ? { note: "The client has not decided this yet." } : {}) });
      continue;
    }

    const topic = before?.topic ?? r.topic;
    const { point: after } = judge({ topic, text: r.text, quote: r.quote, messageId: r.messageId, status: "confirmed", reason: "", agreementQuote: r.agreementQuote }, reply, `${id}-p`);
    if (!after.quote || after.kind === "shortened") continue;
    if (points.some((p) => p.status !== "missing" && p.topic === after.topic && (plain(p.text) === plain(after.text) || plain(p.quote?.text ?? "") === plain(after.quote!.text)))) continue;

    if (!before && SINGLE.has(topic)) before = points.find((p) => p.topic === topic && p.status === "confirmed");
    if (before) {
      // The same number said again in other words is not a change.
      if (!corrected && SINGLE.has(topic) && digits(before.text) && digits(before.text) === digits(after.text)) continue;
      const kind: ChangeKind = corrected || CUE.test(quote.text) || !(SINGLE.has(topic) || topic === "pages") ? "changed" : "conflict";
      changes.push({ id, kind, pointId: before.id, before, after, quote, at, round, state: "open" });
    } else if (points.some((p) => p.topic === topic && p.status === "missing")) fills.push(after);
    else changes.push({ id, kind: "new", after, quote, at, round, state: "open" });
  }
  return { changes, fills };
}

/** Finds changes when no model is available. It covers dates, money, page counts, additions and removals. */
export function changesByRules(points: Pick<Point, "id" | "topic" | "text">[], reply: Message[]): RawChange[] {
  const out: RawChange[] = [];
  for (const m of reply.filter((x) => x.role === "client")) for (const line of sentences(m.text)) {
    const s = line.replace(/^\d{1,2}[.):-]\s*/, "");
    const add = (kind: ChangeKind, topic: Topic, pointId = "") => out.push({ kind, topic, pointId, text: s, quote: s, messageId: m.id, agreementQuote: "" });
    if (DROPS.test(s)) {
      const words = new Set(plain(s).split(" ").filter((w) => w.length > 3));
      const hit = points.find((p) => p.topic !== "goal" && plain(p.text).split(" ").some((w) => words.has(w) && !/^(?:need|want|with|website|page|pages|that|this)$/.test(w)));
      if (hit) add("removed", hit.topic, hit.id);
      continue;
    }
    const topics = readByRules([{ ...m, text: s }]).points.map((p) => p.topic);
    const single = (["deadline", "budget", "pages"] as const).map((t) => [t, points.find((p) => p.topic === t)] as const)
      .find(([t, p]) => p && topics.includes(t) && (digits(s) || (t === "budget" && hasAmount(s))) && digits(s) !== digits(p.text));
    if (single) add("changed", single[0], single[1]!.id);
    else if (ADDS.test(s)) add("new", topics.find((t) => t === "pages" || t === "features") ?? "features");
  }
  return out;
}

const refusedText = (p: Point) => (/^not included:/i.test(p.text) ? p.text : `Not included: ${p.text}`);

/** Applies the user's decision. A refused change leaves the brief as it was. */
export function decide(points: Point[], change: Change, accept: boolean): Point[] {
  if (!accept) return points;
  const { before, after, pointId } = change;
  if (change.kind === "new") return [...points.filter((p) => !(p.status === "missing" && p.topic === after!.topic)), after!];
  const next: Point = after ?? { ...before!, id: `${change.id}-p`, topic: "constraint", text: refusedText(before!), status: change.note ? "unclear" : "confirmed", kind: change.note ? "check" : undefined, reason: change.note, quote: change.quote, agreement: undefined, accepted: undefined };
  return points.some((p) => p.id === pointId) ? points.map((p) => (p.id === pointId ? next : p)) : [...points, next];
}

/** Puts the brief back to before the decision. */
export function undo(points: Point[], change: Change): Point[] {
  if (change.state !== "accepted") return points;
  const added = change.after?.id ?? `${change.id}-p`;
  if (change.kind === "new") return points.filter((p) => p.id !== added);
  return points.some((p) => p.id === added) ? points.map((p) => (p.id === added ? change.before! : p)) : [...points, change.before!];
}

export const KIND_LABEL: Record<ChangeKind, string> = { new: "New request", changed: "Changed", conflict: "Conflicts with the brief", removed: "Taken out" };
const said = (t?: string) => (t ? `\u201c${t.replace(/\s+/g, " ").replace(/[.,;:\s]+$/, "")}\u201d` : "");
export const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export function describe(c: Change) {
  const t = (p?: Point) => p!.text.replace(/[.,;:\s]+$/, "");
  if (c.kind === "new") return `${TOPIC_LABEL[c.after!.topic]}: ${t(c.after)}`;
  if (c.kind === "removed") return `${TOPIC_LABEL[c.before!.topic]}: ${t(c.before)} (taken out)`;
  return `${TOPIC_LABEL[c.before!.topic]}: ${t(c.before)} \u2192 ${t(c.after)}`;
}

/** A message the user can send, so the client sees what was asked later and what was agreed. */
export function changeNote(changes: Change[]) {
  const group = (title: string, list: Change[], line: (c: Change) => string) => (list.length ? [title, ...list.map((c) => `- ${line(c)}`), ""] : []);
  return ["Hi, here is what changed after our first brief:", "",
    ...group("Agreed", changes.filter((c) => c.state === "accepted"), describe),
    ...group("Not agreed, the brief stays as it was", changes.filter((c) => c.state === "refused"), describe),
    ...group("Please confirm", changes.filter((c) => c.state === "open"), (c) => c.before ? `Earlier: ${said(c.before.quote?.text ?? c.before.text)}. Now: ${said(c.quote?.text)}. Which one is right?` : `Is this an addition to the project: ${said(c.quote?.text)}?`),
  ].join("\n").trimEnd() + "\n";
}
