import { needOf } from "./checklist";
import type { Point, Question } from "./types";

const list = (items: string[]) => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
const q = (t: string) => `\u201c${t.replace(/[.,;:\s]+$/, "")}\u201d`;

/** Questions come from templates and the client's own words, so they cannot introduce a new assumption. */
export function buildQuestions(points: Point[]): Question[] {
  const out: Question[] = [];
  const open = points.filter((p) => p.status !== "confirmed");
  const style = open.filter((p) => p.kind === "style" && p.quote);
  const dates = open.filter((p) => p.status === "unclear" && p.topic === "deadline" && p.quote);
  const grouped = new Set([...style, ...dates]);

  for (const p of open.filter((x) => !grouped.has(x))) {
    if (p.status === "missing") {
      const need = needOf(p.topic);
      out.push({ id: `q-${p.id}`, pointIds: [p.id], text: need?.question ?? `Can you tell me more about this: ${p.text}?`, priority: need?.priority ?? 2 });
    } else if (p.kind === "rejected") {
      out.push({ id: `q-${p.id}`, pointIds: [p.id], text: `You said this is not right: ${q(p.text)}. What should it be?`, priority: 1 });
    } else if (p.kind === "suggestion") {
      out.push({ id: `q-${p.id}`, pointIds: [p.id], text: `Should this be part of the project: ${p.text.replace(/[.?!]+$/, "")}?`, priority: 2 });
    } else {
      out.push({ id: `q-${p.id}`, pointIds: [p.id], text: p.quote ? `You wrote ${q(p.quote.text.length > 140 ? p.quote.text.slice(0, 137).trimEnd() + "\u2026" : p.quote.text)}. Can you be more specific?` : `Can you confirm this: ${p.text.replace(/[.?!]+$/, "")}?`, priority: 2 });
    }
  }
  if (dates.length) out.push({ id: "q-date", pointIds: dates.map((p) => p.id), text: `You wrote ${list(dates.slice(0, 3).map((p) => q(p.quote!.text)))}. What exact date does that mean?`, priority: 1 });
  if (style.length) out.push({ id: "q-style", pointIds: style.map((p) => p.id), text: `You wrote ${list(style.slice(0, 4).map((p) => q(p.quote!.text)))}. Can you share one or two examples that look right to you?`, priority: 3 });
  return out.sort((a, b) => a.priority - b.priority);
}
export const SHORT_LIST = 7;
