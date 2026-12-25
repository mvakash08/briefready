import type { Metadata } from "next";
import results from "@/eval/results.json";

export const metadata: Metadata = { title: "Accuracy" };
const NAMES = { deadline: "Deadline", content: "Who supplies content", pages: "Pages or page count", acceptance: "How work is accepted" } as const;
type Field = keyof typeof NAMES;
const FIELDS = Object.keys(NAMES) as Field[];

export default function Accuracy() {
  const { model, rules, baseline, total, date } = results;
  const sum = (s: typeof rules, k: "correct" | "missedDetail" | "falseConfirmed") => FIELDS.reduce((n, f) => n + s.fields[f][k], 0);
  return (
    <main id="main" className="acc wrap">
      <h1>{model ? `The review matched our labels in ${sum(model, "correct")} of ${model.posts * 4} checks` : "Accuracy report"}</h1>
      <p>We labelled {total} public website requests, then compared four details in each one with what BriefReady confirmed. The mistakes are listed below.</p>
      <div className="scroll" tabIndex={0} role="region" aria-label="Results by detail">
        <table>
          <thead><tr><th scope="col">Detail</th>{model && <th scope="col">{model.name} with our checks</th>}<th scope="col">Built-in rules only</th><th scope="col">Always saying &ldquo;missing&rdquo;</th></tr></thead>
          <tbody>{FIELDS.map((f) => <tr key={f}><th scope="row">{NAMES[f]}</th>{model && <td>{model.fields[f].correct} of {model.posts}</td>}<td>{rules.fields[f].correct} of {rules.posts}</td><td>{baseline[f]} of {total}</td></tr>)}</tbody>
        </table>
      </div>

      <h2>What this does not show</h2>
      <ul>
        <li>Most requests leave these details out, so always answering &ldquo;missing&rdquo; also scores well. The last column shows that. Only pages is a balanced test.</li>
        <li>The labels were first made with AI help and have not all been checked by a second person.</li>
        <li>We improved the instructions after looking at mistakes on these same requests. New requests may score lower.</li>
        <li>They come from one website on one day, in English. Chats with several people were not part of this test.</li>
      </ul>

      {model && <>
        <h2>Mistakes</h2>
        <p>{sum(model, "missedDetail")} {sum(model, "missedDetail") === 1 ? "detail was" : "details were"} in the request but not confirmed. {sum(model, "falseConfirmed")} {sum(model, "falseConfirmed") === 1 ? "was" : "were"} confirmed when our label says missing.</p>
        {model.mistakes.length > 0 && <div className="scroll" tabIndex={0} role="region" aria-label="Mistakes"><table>
          <thead><tr><th scope="col">Request</th><th scope="col">Detail</th><th scope="col">What went wrong</th></tr></thead>
          <tbody>{model.mistakes.map((m) => <tr key={`${m.id}${m.field}`}><td><a href={`https://www.freelancer.com/projects/${m.id}`}>{m.id}</a></td><td>{NAMES[m.field as Field]}</td><td>{m.kind === "missed" ? "Written in the request, not confirmed" : "Confirmed, but our label says missing"}</td></tr>)}</tbody>
        </table></div>}
        <h2>Quotes</h2>
        <p>{model.confirmed} points were confirmed, and the words of all {model.quotesFound} were found in the original text. Code checks this before a point can be confirmed. {model.rejectedQuotes} {model.rejectedQuotes === 1 ? "quote" : "quotes"} from the model failed that check and stayed unclear.</p>
        {model.failed > 0 && <p>{model.failed} of {total} requests got no answer from the model and are not counted.</p>}
      </>}
      <p className="note">Run on {date}{model ? `, median ${model.medianSeconds} seconds per review` : ""}. Repeat it with <code>npm run eval</code>.</p>
    </main>
  );
}
