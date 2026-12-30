import type { RawPoint } from "./finalize";
import type { Message, ProjectType, Topic } from "./types";
import * as more from "./languages";
import { agrees, declines, hasAmount, hasExactTime, isHedged, wrap } from "./wording";

const TOPIC_PATTERNS: [Topic, RegExp][] = [
  ["constraint", /\b(?:no|not|without|don['\u2019]?t (?:need|want)|do not (?:need|want))\b.{0,50}\b(?:required|needed|need|want|include|template|e-?commerce|payments?|login|app|wordpress|plugins?)\b/i],
  ["goal", /\b(?:need|want|looking for|build|create|develop|design|redesign|make)\b.{0,70}\b(?:web ?sites?|site|online store|shop|app|application|platform|portal|landing page|store|logo|page)\b/i],
  ["pages", /\b(?:(?:\d+|one|two|three|four|five|six|seven|eight|ten)[- ]?(?:pages?|screens?)|landing page|(?:home|about|contact|services?|products?|pricing|faq|blog|gallery)(?: us)? pages?|pages? (?:required|needed|like|such as|for)|homepage)\b|\bpages?:/i],
  ["features", /\b(?:contact form|forms?|cart|checkout|online payments?|payment gateway|log ?in|accounts?|search|filters?|bookings?|appointments?|gallery|admin|dashboard|live chat|notifications?|whatsapp button|blog|google maps?|calculator|cms|newsletter|reviews|order tracking|multi-?lingual|hindi|seo)\b/i],
  ["content", /\b(?:(?:i|we)(?:['\u2019]ll| will| can| have)?\s+(?:provide|send|share|give|supply|write)|(?:photos?|images?|logo|text|content|copy)\b.{0,30}\b(?:ready|provided|attached|from (?:me|us|our side))|you (?:will )?(?:write|supply|provide) (?:the )?(?:text|content|copy|images))/i],
  ["budget", /\bbudget\b/i],
  ["responsibility", /\b(?:hosting|domain|maintenance|maintain|support after|post[- ]launch|training)\b/i],
  ["acceptance", /\b(?:approv(?:e|al)|sign[- ]?off|accept(?:ed|ance)|tested|test (?:it|everything)|rounds? of (?:changes|revisions)|revisions?|done when|finished when)\b/i],
  ["design", /\b(?:colou?rs?|fonts?|theme|like (?:https?:|www\.)|similar to|look(?:s)? like|style)\b/i],
];
const MORE_TOPICS = (["goal", "pages", "features", "content", "budget", "acceptance"] as const).map((t) => [t, wrap(more.TOPIC[t], "iu")] as const);
const SOFT_DEADLINE = wrap(more.TOPIC.deadline, "iu"), REFUSAL = wrap(more.REFUSAL, "iu"), MORE_HINT = wrap(more.TIME_HINT, "iu");
const TIME_HINT = /\b(?:deadline|by|before|within|until|launch|ready|deliver|finish|live|complete|need(?:ed)?|timeline|in)\b/i;

export function guessType(text: string): ProjectType {
  if (/\b(?:e-?commerce|online (?:store|shop)|woocommerce|shopify|cart|sell (?:products|online))\b/i.test(text)) return "store";
  if (/\b(?:mobile app|android|ios app|web app|saas|platform|portal|application)\b/i.test(text)) return "app";
  if (/\b(?:design only|figma|logo|mock-?ups?|not a live website)\b/i.test(text)) return "design";
  if (/\b(?:web ?site|site|landing page|wordpress|web ?page)\b/i.test(text)) return "website";
  return "other";
}

export function sentences(text: string): string[] {
  return text.split(/\n+|(?<=[.!?\u0964])(?<!\b(?:dr|mr|mrs|ms|prof|st|no|rs)\.)\s+(?=\S)/i).map((s) => s.trim().replace(/^[-*\u2022]\s*/, "")).filter((s) => s.length > 1);
}

/** The reader used when no model is available. It finds less, but follows the same final rules. */
export function readByRules(messages: Message[]): { projectType: ProjectType; points: RawPoint[] } {
  const points: RawPoint[] = [];
  messages.forEach((m, i) => {
    for (const s of sentences(m.text)) {
      const topics = TOPIC_PATTERNS.filter(([, r]) => r.test(s)).map(([t]) => t);
      for (const [t, r] of MORE_TOPICS) if (r.test(s) && !topics.includes(t)) topics.push(t);
      if (REFUSAL.test(s) && declines(s) && !topics.includes("constraint")) topics.push("constraint");
      if (hasAmount(s) && !topics.includes("budget")) topics.push("budget");
      if ((hasExactTime(s) && (TIME_HINT.test(s) || MORE_HINT.test(s)) && !/\b(?:support|warranty|free)\b/i.test(s)) || /\bdeadline\b/i.test(s) || /\b(?:ready|live|finished|done|launch(?:ed)?)\b.{0,20}\b(?:by|before)\b/i.test(s) || (SOFT_DEADLINE.test(s) && !topics.includes("budget"))) topics.push("deadline");
      if (topics.includes("constraint")) topics.splice(0, topics.length, "constraint");
      const answer = m.role === "builder" ? messages.slice(i + 1).find((x) => x.role === "client") : undefined;
      for (const topic of topics) {
        if (m.role === "builder" && topic !== "features" && topic !== "pages") continue;
        points.push({
          topic, text: s.replace(/^(?:should i|shall i|can i|do you want(?: me)? to|do you want)\s+/i, "").replace(/\?$/, ""), quote: s, messageId: m.id,
          status: (m.role === "client" && /\?$/.test(s)) || isHedged(s) || (topic === "budget" && !hasAmount(s)) ? "unclear" : "confirmed",
          reason: /\?$/.test(s) ? "The client asked this as a question." : "",
          agreementQuote: answer ? (agrees(answer.text) || isHedged(answer.text) ? sentences(answer.text)[0] : "") : "",
        });
      }
    }
  });
  return { projectType: guessType(messages.map((m) => m.text).join("\n")), points };
}

export interface OpenItem { id: string; topic: Topic; question: string }
export interface RawAnswer { openId: string; text: string; quote: string; settled: boolean; /** Set when each answer is its own message */ messageId?: string }

/** Matches numbered answers to numbered questions, then falls back to topics. */
export function answersByRules(open: OpenItem[], reply: Message[]): RawAnswer[] {
  const out: RawAnswer[] = [];
  const text = reply.filter((m) => m.role === "client").map((m) => m.text).join("\n");
  const numbered = [...text.matchAll(/^\s*(\d{1,2})[.):-]\s*(\S.*)$/gm)];
  if (numbered.length) {
    for (const [, n, a] of numbered) {
      const item = open[Number(n) - 1];
      if (item) out.push({ openId: item.id, text: a.trim(), quote: a.trim(), settled: !isHedged(a) });
    }
    return out;
  }
  const found = readByRules(reply).points;
  for (const item of open) {
    const hit = found.find((p) => p.topic === item.topic && !out.some((o) => o.quote === p.quote));
    if (hit) out.push({ openId: item.id, text: hit.text, quote: hit.quote, settled: hit.status === "confirmed" });
  }
  return out;
}
