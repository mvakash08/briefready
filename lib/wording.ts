const STYLE = "modern|simple|clean|professional|premium|luxur(?:y|ious)|elegant|beautiful|stunning|attractive|polished|sleek|classy|trendy|minimal(?:ist)?|eye[- ]catching|engaging|nice|cool|good[- ]looking|user[- ]friendly|easy to (?:use|navigate)|intuitive|world[- ]class|high[- ]quality|catchy|unique|creative|visually appealing";
const TIME = "asap|as soon as possible|quick(?:ly)?|fast turnaround|urgent(?:ly)?|soon|immediately|right away|early next (?:week|month|year)";
const AMOUNT = "affordable|cheap|reasonable (?:price|budget|cost)|low budget|a few pages|some pages|etc\\.?|and so on|basic features|usual (?:stuff|features|pages)|normal features|standard (?:features|pages)";
const HEDGE = "maybe|perhaps|possibly|might|if possible|later on|maybe later|not sure|we(?:'|\u2019)?ll see|think about it|to be decided|tbd|would be nice|optional(?:ly)?|you decide|up to you|don(?:'|\u2019)?t know";

export type VagueKind = "style" | "date" | "check";
const wrap = (s: string) => new RegExp(`(?<![\\w-])(?:${s})(?![\\w-])`, "gi");

export function findVague(text: string): { start: number; end: number; text: string; kind: VagueKind }[] {
  const out: { start: number; end: number; text: string; kind: VagueKind }[] = [];
  for (const [src, kind] of [[STYLE, "style"], [TIME, "date"], [AMOUNT, "check"]] as const) {
    for (const m of text.matchAll(wrap(src))) out.push({ start: m.index, end: m.index + m[0].length, text: m[0], kind });
  }
  return out.sort((a, b) => a.start - b.start);
}
export const isHedged = (t: string) => wrap(HEDGE).test(t);

const MONTH = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const NUM = "\\d+|one|two|three|four|five|six|seven|eight|ten|twelve";
const EXACT = new RegExp(`\\b(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH})|(?:${MONTH})\\s+\\d{1,2}|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}|\\d{4}-\\d{2}-\\d{2}|(?:${NUM})\\s*(?:-|to)?\\s*(?:\\d+\\s*)?(?:working\\s+|business\\s+)?(?:day|week|month)s?)\\b`, "i");
/** A date or a counted period. "Before the festival" is not one. */
export const hasExactTime = (t: string) => EXACT.test(t);
export const hasAmount = (t: string) => /(?:[₹$€£]|\b(?:rs\.?|inr|usd|eur|gbp|aud|cad)\b)\s*\d|\d[\d,.]*\s*(?:k|lakhs?|rupees|dollars|euros|pounds|inr|usd|eur|gbp)\b/i.test(t);
/** "No thanks", "we don't need it". Not "no problem". */
export const declines = (t: string) => /^\W*(?:no|nope|nah|not)\b(?! (?:problem|issue|worries))|\b(?:do not|don['\u2019]?t|won['\u2019]?t|not) (?:need|want|required|necessary|include|add)\b|\bskip (?:it|that|this|the|any)\b|\bleave (?:it|that|this)\b(?! (?:to|with|up)\b)|\bleave out\b|\bnot (?:needed|required|necessary)\b/i.test(t);
export const agrees = (t: string) => /^\s*(?:yes|yeah|yep|yup|ok(?:ay)?|sure|haan|correct|right|please do|go ahead|sounds good|perfect|agreed|definitely|of course|great)\b/i.test(t) && !isHedged(t) && !declines(t);
