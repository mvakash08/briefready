import type { Message, Point, Quote } from "@/lib/types";
import { STATUS_LABEL } from "./icons";

interface Span { quote: Quote; point: Point }

/** The original wording, never altered. Marks sit on top of it. */
export default function Source({ messages, names, points, picked, onPick }: { messages: Message[]; names: Record<string, string>; points: Point[]; picked?: string; onPick: (id: string) => void }) {
  const spans: Span[] = points.flatMap((point) => [point.quote, point.agreement].filter((q): q is Quote => !!q).map((quote) => ({ quote, point })));
  return (
    <section className="source" aria-labelledby="source-title" tabIndex={0}>
      <h2 id="source-title">Original request</h2>
      {messages.map((m, i) => {
        const here = spans.filter((x) => x.quote.messageId === m.id).sort((a, b) => a.quote.start - b.quote.start || a.quote.end - b.quote.end);
        const parts: React.ReactNode[] = [];
        const used = new Set<string>();
        let at = 0;
        for (const { quote, point } of here) {
          if (quote.start < at) continue; // Two points can share words. The first keeps the mark.
          parts.push(m.text.slice(at, quote.start));
          const first = !used.has(point.id) && quote === point.quote;
          used.add(point.id);
          parts.push(
            <mark key={`${point.id}-${quote.start}`} id={first ? `mark-${point.id}` : undefined} role="button" tabIndex={0} className={`mk mk-${point.status}${picked === point.id ? " on" : ""}`}
              aria-label={`${quote.text}. ${STATUS_LABEL[point.status]}. Show point`} onClick={() => onPick(point.id)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(point.id); } }}>{m.text.slice(quote.start, quote.end)}</mark>,
          );
          at = quote.end;
        }
        parts.push(m.text.slice(at));
        return (
          <div key={m.id} className={`msg ${m.role}`}>
            {m.round > 0 && messages[i - 1]?.round !== m.round && <p className="round">Reply {m.round}</p>}
            <p className="by">{names[m.id] ?? "Client"}{m.role === "builder" && <span> (your side)</span>}</p>
            <p className="tx">{parts}</p>
          </div>
        );
      })}
    </section>
  );
}
