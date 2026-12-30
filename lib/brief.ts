import { day, describe } from "./changes";
import { TOPICS, TOPIC_LABEL, TYPE_LABEL, type Change, type Point, type ProjectType, type Question } from "./types";

export const TBC = "To be confirmed";
const cq = (t: string) => `\u201c${t.replace(/\s+/g, " ")}\u201d`;

/** Only confirmed points appear as facts. Everything else is written as To be confirmed. */
export function buildBrief(points: Point[], type: ProjectType, title: string, changes: Change[] = []) {
  const accepted = points.filter((p) => p.accepted);
  const open = points.filter((p) => p.status !== "confirmed").length;
  const lines = [`# ${title.trim() || "Project brief"}`, "", `Type: ${TYPE_LABEL[type]}`, open ? `Status: Draft, ${open} ${open === 1 ? "point" : "points"} to be confirmed` : "Status: All points confirmed"];
  if (accepted.length) lines.push(`Accepted by the client: ${accepted.length} ${accepted.length === 1 ? "point" : "points"}, ${day(accepted.map((p) => p.accepted!).sort().at(-1)!)}`);
  lines.push("");
  for (const topic of TOPICS) {
    const here = points.filter((p) => p.topic === topic);
    if (!here.length) continue;
    lines.push(`## ${TOPIC_LABEL[topic]}`);
    for (const p of here.filter((x) => x.status === "confirmed")) lines.push(`- ${p.text}${p.byUser && !p.quote ? " (added by the freelancer)" : ""}`);
    for (const p of here.filter((x) => x.status === "unclear")) lines.push(`- ${TBC}: ${p.quote ? `${p.kind === "rejected" ? "the client did not accept" : p.kind === "suggestion" ? "suggested, not agreed" : "client wrote"} ${cq(p.kind === "rejected" ? p.text : p.quote.text)}` : p.kind === "rejected" ? `the client did not accept ${cq(p.text)}` : p.text}`);
    for (const p of here.filter((x) => x.status === "missing")) lines.push(`- ${TBC}: ${p.text.toLowerCase()}`);
    lines.push("");
  }
  if (changes.length) {
    lines.push("## Changes since the first review");
    for (const c of changes) lines.push(`- ${c.state === "open" ? "To be decided" : `${c.state === "accepted" ? "Agreed" : "Not agreed"}, ${day(c.decidedAt ?? c.at)}`}: ${describe(c)}${c.quote ? `. Client wrote ${cq(c.quote.text.replace(/[.,;:\s]+$/, ""))}` : ""}`);
    lines.push("");
  }
  return lines.join("\n").trimEnd() + "\n";
}

const DELIVERABLE = new Set(["goal", "pages", "features", "content", "design", "acceptance"]);
export const deliverables = (points: Point[]) => points.filter((p) => p.status === "confirmed" && DELIVERABLE.has(p.topic));
export const openItems = (points: Point[]) => points.filter((p) => p.status !== "confirmed");

export function checklistText(points: Point[], done: string[]) {
  return ["Deliverables", ...deliverables(points).map((p) => `[${done.includes(p.id) ? "x" : " "}] ${p.text}`), "", TBC, ...openItems(points).map((p) => `[ ] ${TOPIC_LABEL[p.topic]}: ${p.quote ? cq(p.quote.text) : p.text}`)].join("\n") + "\n";
}
export const questionsText = (qs: Question[]) => `Hi, before I send a quote I would like to check a few details:\n\n${qs.map((x, i) => `${i + 1}. ${x.text}`).join("\n")}\n\nShort answers are fine. Thank you!\n`;
