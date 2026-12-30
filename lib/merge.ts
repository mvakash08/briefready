import { judge, missingPoints } from "./finalize";
import { agrees, declines, isBareAnswer } from "./wording";
import type { OpenItem, RawAnswer } from "./rules";
import type { Message, Point, ProjectType } from "./types";

/**
 * Applies a client's reply. An open point changes only when quoted words from the reply back it up,
 * and the answer goes through the same rules as the first review.
 */
export function applyAnswers(points: Point[], open: OpenItem[], pointIds: Record<string, string[]>, answers: RawAnswer[], reply: Message[], type: ProjectType) {
  const changed: string[] = [];
  let next = [...points];
  for (const a of answers) {
    const item = open.find((o) => o.id === a.openId);
    const ids = item && pointIds[item.id];
    if (!item || !ids?.length) continue;
    const old = next.find((p) => p.id === ids[0]);
    if (!old || old.status === "confirmed") continue;
    const id = `${old.id}-r${reply[0].round}`;
    let { point } = judge({ topic: old.topic, text: a.text, quote: a.quote, messageId: a.messageId ?? reply[0].id, status: a.settled ? "confirmed" : "unclear", reason: "", agreementQuote: "" }, reply, id);
    if (!point.quote || point.kind === "shortened") continue;
    // "Yes" and "no" only mean something next to the suggestion they answer. Anything else stays in the client's words.
    if (old.kind === "suggestion" && point.status === "confirmed") {
      if (declines(point.quote.text)) point = { ...point, topic: "constraint", text: `Not included: ${old.text}` };
      else if (agrees(point.quote.text)) {
        // "Yes, but only UPI" keeps the condition.
        const extra = point.quote.text.match(/[,.;:]\s*(\S.{3,})$|\s(but\s.+|only\s.+)$/is);
        point = { ...point, text: extra ? `${old.text}: ${(extra[1] ?? extra[2]).trim()}` : old.text };
      }
    } else if (isBareAnswer(point.quote.text)) {
      point = { ...point, status: "unclear", kind: "check", text: old.text, reason: `The client answered \u201c${point.quote.text}\u201d, which does not settle this.` };
    }
    next = next.flatMap((p) => (p.id === old.id ? [point] : ids.includes(p.id) && point.status === "confirmed" ? [] : [p]));
    changed.push(id);
  }
  next = next.filter((p) => p.status !== "missing");
  return { points: [...next, ...missingPoints(next, type)], changed };
}
