import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import { z } from "zod";
import { findChanges } from "./changes";
import { missingPoints } from "./finalize";
import { applyAnswers } from "./merge";
import { TOPICS, type Change, type Message, type Point, type ProjectType, type Question } from "./types";
import { declines, isBareAnswer } from "./wording";

/**
 * The whole brief travels inside the link, after the # sign. Browsers never send that part to a server,
 * so the client needs no account and this app needs no database.
 */
const text = (max: number) => z.string().max(max);
export const inviteSchema = z.object({
  v: z.literal(1), id: text(40).min(8), title: text(120), from: text(80),
  points: z.array(z.object({ id: text(80), topic: z.enum(TOPICS), text: text(2000), quote: text(2000).optional(), /** The quote is the builder's, not the client's */ asked: z.literal(true).optional(), agreed: text(2000).optional() })).max(120),
  questions: z.array(z.object({ id: text(100), text: text(600), yesNo: z.boolean().optional() })).max(60),
});
export type Invite = z.infer<typeof inviteSchema>;
/** For a point: true accepts it, a string rejects it and says what it should be. */
export const answerLinkSchema = z.object({
  v: z.literal(1), id: text(40).min(8), rid: text(40).min(8), name: text(80), at: text(40),
  points: z.record(text(80), z.union([z.literal(true), text(1000)])), answers: z.record(text(100), text(2000)),
});
export type ClientReply = z.infer<typeof answerLinkSchema>;
/** What was sent, kept in the sender's browser to match the reply. */
export interface Share { id: string; at: string; points: { id: string; text: string; /** Shown to the client as this other point, because the wording is the same */ sameAs?: string }[]; questions: { id: string; text: string; pointIds: string[] }[] }

export function pack(data: unknown) {
  const bytes = deflateSync(strToU8(JSON.stringify(data)), { level: 9 });
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function unpack<T>(code: string, schema: z.ZodType<T>): T | undefined {
  if (code.length > 60_000) return;
  try {
    const bytes = Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    return schema.parse(JSON.parse(strFromU8(inflateSync(bytes))));
  } catch { /* cut off, edited or not ours */ }
}
/** Finds a client's reply link inside pasted text. */
export const replyCode = (t: string) => t.match(/#a=([\w-]{20,})/)?.[1];

export function makeInvite(points: Point[], questions: Question[], title: string, from: string, id: string, at: string, messages: Message[] = []): { invite: Invite; share: Share } {
  const sure = points.filter((p) => p.status === "confirmed");
  const first = (p: Point) => sure.find((x) => x.text.toLowerCase() === p.text.toLowerCase())!;
  const builder = new Set(messages.filter((m) => m.role === "builder").map((m) => m.id));
  const theirs = (p: Point) => !p.agreement && !builder.has(p.quote!.messageId);
  const suggestion = new Set(points.filter((p) => p.kind === "suggestion" && p.status === "unclear").map((p) => p.id));
  return {
    invite: {
      v: 1, id, title: title.trim(), from: from.trim(),
      points: sure.filter((p) => first(p).id === p.id).map((p) => ({ id: p.id, topic: p.topic, text: p.text, ...(p.quote && (p.quote.text !== p.text || !theirs(p)) ? { quote: p.quote.text, ...(theirs(p) ? {} : { asked: true as const }), ...(p.agreement ? { agreed: p.agreement.text } : {}) } : {}) })),
      questions: questions.map((q) => ({ id: q.id, text: q.text, ...(q.pointIds.length === 1 && suggestion.has(q.pointIds[0]) ? { yesNo: true } : {}) })),
    },
    share: { id, at, points: sure.map((p) => ({ id: p.id, text: p.text, ...(first(p).id !== p.id ? { sameAs: first(p).id } : {}) })), questions: questions.map(({ id, text, pointIds }) => ({ id, text, pointIds })) },
  };
}

/** Puts a client's answers into the brief. Every answer goes through the same rules as a pasted reply. */
export function applyClientReply(points: Point[], share: Share, reply: ClientReply, type: ProjectType, round: number) {
  // One verdict covers every point with the same wording. A correction is recorded once.
  const verdicts: ClientReply["points"] = { ...reply.points };
  for (const p of share.points) if (p.sameAs && verdicts[p.sameAs] !== undefined) verdicts[p.id] = verdicts[p.sameAs] === true ? true : "";
  const at = reply.at, messages: Message[] = [];
  const say = (t: string) => { const id = `r${round}-${messages.length + 1}`; messages.push({ id, role: "client", text: t, round }); return id; };
  let accepted = 0, outdated = 0;
  const changes: Change[] = [], rejected: string[] = [];

  const answered = share.questions.flatMap((q) => { const t = reply.answers[q.id]?.trim(); return t ? [{ q, t, messageId: say(t) }] : []; });
  const open = answered.map(({ q }) => ({ id: q.id, question: q.text, topic: points.find((p) => q.pointIds.includes(p.id))?.topic ?? ("goal" as const) }));

  const corrections = share.points.flatMap((sent) => {
    const verdict = verdicts[sent.id], now = points.find((p) => p.id === sent.id);
    if (verdict === undefined) return [];
    // The wording changed after the link was made, so this verdict is about something else.
    if (!now || now.text !== sent.text || now.status !== "confirmed") { outdated++; return []; }
    if (verdict === true) { accepted++; return []; }
    rejected.push(sent.id);
    return verdict.trim() ? [{ point: now, text: verdict.trim(), messageId: say(verdict.trim()) }] : [];
  });
  corrections.forEach(({ point, text, messageId }, i) => {
    const kind = isBareAnswer(text) || (declines(text) && text.split(/\s+/).length <= 5) ? "removed" as const : "changed" as const;
    const { changes: [c] } = findChanges([{ kind, pointId: point.id, topic: point.topic, text, quote: text, messageId, agreementQuote: "" }], points, messages, [], round, at, true);
    if (c) changes.push({ ...c, id: `c${round}-k${i + 1}`, ...(c.after ? { after: { ...c.after, id: `c${round}-k${i + 1}-p` } } : {}) });
  });

  const marked = points.map((p): Point => verdicts[p.id] === true && share.points.some((x) => x.id === p.id && x.text === p.text) && p.status === "confirmed" ? { ...p, accepted: at }
    : rejected.includes(p.id) ? { ...p, status: "unclear", kind: "rejected", reason: "The client said this is not right.", accepted: undefined } : p);
  const out = messages.length ? applyAnswers(marked, open, Object.fromEntries(share.questions.map((q) => [q.id, q.pointIds])), answered.map(({ q, t, messageId }) => ({ openId: q.id, text: t, quote: t, settled: true, messageId })), messages, type)
    : { points: [...marked.filter((p) => p.status !== "missing"), ...missingPoints(marked.filter((p) => p.status !== "missing"), type)], changed: [] as string[] };
  return { points: out.points, changed: out.changed, messages, changes, accepted, rejected: rejected.length, answered: answered.length, outdated };
}
