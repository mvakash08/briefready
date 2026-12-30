export interface Line { sender: string; text: string }
export interface Parsed { kind: "chat" | "email" | "text"; lines: Line[]; senders: string[] }

const STAMP = /^\[?(\d{1,4}[./-]\d{1,2}[./-]\d{2,4}),?\s+(\d{1,2}[:.]\d{2}(?::\d{2})?\s*(?:[ap]\.?\s?m\.?)?)\]?\s*(?:[-\u2013]\s*)?(.*)$/i;
const NAMED = /^([^\s:][^:\n]{0,39}):\s+(\S.*)$/;
const ROLE_WORD = /^(client|customer|me|you|freelancer|developer|designer|builder|agency)$/i;
const tidy = (s: string) => s.replace(/\r\n?/g, "\n").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").replace(/[\u202f\u00a0]/g, " ");

/** Splits a paste into messages with senders. Falls back to one message when unsure. */
export function parseRequest(input: string): Parsed {
  const text = tidy(input).trim();
  let rows = text.split("\n");
  const done = (kind: Parsed["kind"], lines: Line[]): Parsed => {
    const clean = lines.map((l) => ({ ...l, text: l.text.trim() })).filter((l) => l.text && !/^<?(media|image|video|audio|sticker|document) omitted>?$/i.test(l.text));
    return { kind, lines: clean, senders: [...new Set(clean.map((l) => l.sender))] };
  };

  // WhatsApp export: every message starts with a date and time. Some start with an undated privacy notice.
  if (/end-to-end encrypted/i.test(rows[0]) && STAMP.test(rows.find((r, i) => i > 0 && r.trim()) ?? "")) rows = rows.slice(1).filter((r, i, a) => r.trim() || a.slice(0, i).some((x) => x.trim()));
  if (rows.filter((r) => STAMP.test(r)).length >= 1 && STAMP.test(rows[0])) {
    const lines: Line[] = [];
    let live = false;
    for (const r of rows) {
      const s = r.match(STAMP);
      if (s) {
        const m = s[3].match(/^([^:]{1,60}):\s?(.*)$/);
        live = !!m; // Lines without a name are notices such as "Messages are encrypted".
        if (m) lines.push({ sender: m[1].trim(), text: m[2] });
      } else if (live) lines[lines.length - 1].text += "\n" + r;
    }
    if (lines.length) return done("chat", lines);
  }

  // Email with headers.
  if (/^(from|subject|to|date|sent):/i.test(rows[0])) {
    let i = 0, sender = "Client", subject = "";
    for (; i < rows.length && (/^(from|to|cc|bcc|date|sent|subject|reply-to):/i.test(rows[i])); i++) {
      const [, k, v] = rows[i].match(/^([\w-]+):\s*(.*)$/)!;
      if (/^from$/i.test(k)) sender = v.replace(/<.*?>|"/g, "").trim() || sender;
      if (/^subject$/i.test(k)) subject = v.trim();
    }
    const body = rows.slice(i).join("\n").trim();
    if (body) return done("email", [{ sender, text: subject ? `${subject}\n${body}` : body }]);
  }

  // "Name: message" lines. Needs a repeated name or a role word, so "Pages: Home, About" is not read as a person.
  const named = rows.map((r) => r.match(NAMED));
  if (named[0]) {
    const count = new Map<string, number>();
    named.forEach((m) => m && count.set(m[1].trim(), (count.get(m[1].trim()) ?? 0) + 1));
    const people = new Set([...count].filter(([n, c]) => c > 1 || ROLE_WORD.test(n)).map(([n]) => n));
    if (people.has(named[0][1].trim())) {
      if ([...people].length === 1) [...count.keys()].filter((n) => !/\b(pages?|budget|deadline|features?|design|content|note|timeline|scope)\b/i.test(n)).forEach((n) => people.add(n));
      const lines: Line[] = [];
      rows.forEach((r, i) => {
        const m = named[i];
        if (m && people.has(m[1].trim())) lines.push({ sender: m[1].trim(), text: m[2] });
        else lines[lines.length - 1].text += "\n" + r;
      });
      return done("chat", lines);
    }
  }
  return done("text", [{ sender: "Client", text }]);
}

export const looksLikeBuilder = (name: string) => /^(me|you|freelancer|developer|designer|builder|agency)$/i.test(name);

/** Hides phone numbers and email addresses before anything leaves the browser. */
export function maskPrivate(text: string) {
  let hidden = 0;
  const out = text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, () => (hidden++, "[email hidden]"))
    .replace(/(?<![\w,.])\+?\d(?:[ -]?\d){9,13}(?![\w,]|\.\d)/g, (m) => (/^\d{4}-\d{2}-\d{2}/.test(m) ? m : (hidden++, "[phone hidden]")));
  return { text: out, hidden };
}
