import * as more from "./languages";

const STYLE = "modern|simple|clean|professional|premium|luxur(?:y|ious)|elegant|beautiful|stunning|attractive|polished|sleek|classy|trendy|minimal(?:ist)?|eye[- ]catching|engaging|nice|cool|good[- ]looking|user[- ]friendly|easy to (?:use|navigate)|intuitive|world[- ]class|high[- ]quality|catchy|unique|creative|visually appealing";
const TIME = "asap|as soon as possible|quick(?:ly)?|fast turnaround|urgent(?:ly)?|soon|immediately|right away|early next (?:week|month|year)";
const AMOUNT = "affordable|cheap|reasonable (?:price|budget|cost)|low budget|a few pages|some pages|etc\\.?|and so on|basic features|usual (?:stuff|features|pages)|normal features|standard (?:features|pages)";
const HEDGE = "maybe|perhaps|possibly|might|if possible|later on|maybe later|not sure|we(?:'|\u2019)?ll see|think about it|to be decided|tbd|would be nice|optional(?:ly)?|you decide|up to you|don(?:'|\u2019)?t know";

export type VagueKind = "style" | "date" | "check";
/** Whole words only. Letters and vowel signs of any script count as part of a word. */
export const wrap = (s: string, flags = "giu") => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_-])(?:${s})(?![\\p{L}\\p{M}\\p{N}_-])`, flags);
const both = (en: string, other: string) => wrap(`${other}|${en}`);
const VAGUE = [[both(STYLE, more.STYLE), "style"], [both(TIME, more.TIME), "date"], [both(AMOUNT, more.AMOUNT), "check"]] as const;
const HEDGED = wrap(`${more.HEDGE}|${HEDGE}`, "iu");

export function findVague(text: string): { start: number; end: number; text: string; kind: VagueKind }[] {
  const out: { start: number; end: number; text: string; kind: VagueKind }[] = [];
  for (const [words, kind] of VAGUE) {
    for (const m of text.matchAll(words)) out.push({ start: m.index, end: m.index + m[0].length, text: m[0], kind });
  }
  return out.sort((a, b) => a.start - b.start);
}
export const isHedged = (t: string) => HEDGED.test(t);

const MONTH = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const NUM = "\\d+|one|two|three|four|five|six|seven|eight|ten|twelve";
const EXACT = new RegExp(`\\b(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH})|(?:${MONTH})\\s+\\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}|\\d{4}-\\d{2}-\\d{2}|(?:${NUM})\\s*(?:-|to)?\\s*(?:\\d+\\s*)?(?:working\\s+|business\\s+)?(?:day|week|month)s?)\\b`, "i");
/** A date or a counted period. "Before the festival" is not one. */
const EXACT_MORE = wrap(more.EXACT_TIME, "iu");
export const hasExactTime = (t: string) => EXACT.test(t) || EXACT_MORE.test(t);
const MONEY_MORE = wrap(more.MONEY, "iu");
export const hasAmount = (t: string) => MONEY_MORE.test(t) || /(?:[₹$€£]|\b(?:rs\.?|inr|usd|eur|gbp|aud|cad)\b)\s*\d|\d[\d,.]*\s*(?:k|lakhs?|rupees|dollars|euros|pounds|inr|usd|eur|gbp)\b/i.test(t);
/** "No thanks", "we don't need it". Not "no problem". */
const REFUSES = wrap(more.REFUSAL, "iu"), STARTS_NO = new RegExp(`^[^\\p{L}\\p{N}]*(?:${more.NO})(?![\\p{L}\\p{M}])`, "iu"), STARTS_YES = new RegExp(`^[^\\p{L}\\p{N}]*(?:${more.YES})(?![\\p{L}\\p{M}])`, "iu");
export const declines = (t: string) => REFUSES.test(t) || STARTS_NO.test(t) || /^[^\p{L}\p{N}]*(?:no|nope|nah|not)\b(?! (?:problem|issue|worries))|\b(?:do not|don['\u2019]?t|won['\u2019]?t|not) (?:need|want|required|necessary|include|add)\b|\bskip (?:it|that|this|the|any)\b|\bleave (?:it|that|this)\b(?! (?:to|with|up)\b)|\bleave out\b|\bnot (?:needed|required|necessary)\b/iu.test(t);
export const agrees = (t: string) => (STARTS_YES.test(t) || /^\s*(?:yes|yeah|yep|yup|ok(?:ay)?|sure|haan|correct|right|please do|go ahead|sounds good|perfect|agreed|definitely|of course|great)\b/i.test(t)) && !isHedged(t) && !declines(t);
const BARE = new RegExp(`^[^\\p{L}\\p{N}]*(?:yes|yeah|no|nope?|ok(?:ay)?|sure|${more.YES}|${more.NO})[^\\p{L}\\p{N}]*$`, "iu");
/** "Yes" or "no" with nothing else, which only means something next to a question. */
export const isBareAnswer = (t: string) => BARE.test(t);
