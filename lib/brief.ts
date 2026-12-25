import { TOPICS, TOPIC_LABEL, TYPE_LABEL, type Point, type ProjectType, type Question } from "./types";

export const TBC = "To be confirmed";
const cq = (t: string) => `\u201c${t.replace(/\s+/g, " ")}\u201d`;

/** Only confirmed points appear as facts. Everything else is written as To be confirmed. */
export function buildBrief(points: Point[], type: ProjectType, title: string) {
  const open = points.filter((p) => p.status !== "confirmed").length;
  const lines = [`# ${title.trim() || "Project brief"}`, "", `Type: ${TYPE_LABEL[type]}`, open ? `Status: Draft, ${open} ${open === 1 ? "point" : "points"} to be confirmed` : "Status: All points confirmed", ""];
  for (const topic of TOPICS) {
    const here = points.filter((p) => p.topic === topic);
    if (!here.length) continue;
    lines.push(`## ${TOPIC_LABEL[topic]}`);
    for (const p of here.filter((x) => x.status === "confirmed")) lines.push(`- ${p.text}${p.byUser && !p.quote ? " (added by the freelancer)" : ""}`);
    for (const p of here.filter((x) => x.status === "unclear")) lines.push(`- ${TBC}: ${p.quote ? `${p.kind === "suggestion" ? "suggested, not agreed" : "client wrote"} ${cq(p.quote.text)}` : p.text}`);
    for (const p of here.filter((x) => x.status === "missing")) lines.push(`- ${TBC}: ${p.text.toLowerCase()}`);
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
