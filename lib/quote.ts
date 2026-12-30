import type { Message, Quote } from "./types";

const same: Record<string, string> = { "\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"', "\u00a0": " ", "\u202f": " " };

/** Collapses spacing and quote marks, and remembers where each character came from. */
function normalise(input: string) {
  let text = "";
  const map: number[] = [];
  for (let i = 0; i < input.length; i++) {
    let c = same[input[i]] ?? input[i];
    if (/\s/.test(c)) { if (text.endsWith(" ")) continue; c = " "; }
    text += c;
    map.push(i);
  }
  return { text, map };
}

/**
 * Finds a quote in one message. The result is always cut from the original text,
 * so what the user sees can never be the model's own wording.
 */
export function locate(quote: string, message: Message): Quote | undefined {
  const whole = normalise(quote).text.trim();
  // Readers sometimes wrap a phrase in quote marks or add a full stop, so try it without them too.
  return find(whole, message) ?? find(whole.replace(/^["'.\s]+|["'.,;:\s]+$/g, ""), message);
}

function find(needle: string, message: Message): Quote | undefined {
  if (!/[\p{L}\p{N}]/u.test(needle)) return;
  const hay = normalise(message.text);
  let at = hay.text.indexOf(needle);
  if (at < 0) {
    const lower = hay.text.toLowerCase();
    // Lowercasing can change length in some scripts; skip the loose match there.
    if (lower.length === hay.text.length) at = lower.indexOf(needle.toLowerCase());
  }
  if (at < 0) return;
  const start = hay.map[at];
  const end = hay.map[at + needle.length - 1] + 1;
  return { messageId: message.id, start, end, text: message.text.slice(start, end) };
}

export function locateAny(quote: string, messages: Message[], preferredId?: string) {
  const first = messages.find((m) => m.id === preferredId);
  for (const m of first ? [first, ...messages.filter((x) => x !== first)] : messages) {
    const hit = locate(quote, m);
    if (hit) return hit;
  }
}

/**
 * For a quote with a few words left out, such as "Build a website" from "Build a modern website".
 * Returns the full original words. Callers must not treat this as proof.
 */
export function locateShortened(quote: string, messages: Message[]): Quote | undefined {
  const words = (t: string) => [...t.toLowerCase().matchAll(/[\p{L}\p{N}]+/gu)];
  const need = words(quote).map((m) => m[0]);
  if (need.length < 2) return;
  for (const m of messages) {
    if (m.text.toLowerCase().length !== m.text.length) continue;
    const have = words(m.text);
    for (let from = 0; from < have.length; from++) {
      let at = from, n = 0;
      while (n < need.length && at < have.length && at - from < need.length + 3) if (have[at++][0] === need[n]) n++; else if (!n) break;
      if (n < need.length) continue;
      const start = have[from].index, end = have[at - 1].index + have[at - 1][0].length;
      return { messageId: m.id, start, end, text: m.text.slice(start, end) };
    }
  }
}

export const overlaps = (a: Quote, b: Quote) => a.messageId === b.messageId && a.start < b.end && b.start < a.end;
