import type { Metadata } from "next";
import languages from "@/eval/language-first-run.json";
import results from "@/eval/results.json";

export const metadata: Metadata = { title: "Accuracy" };
const NAMES = { deadline: "Deadline", content: "Who supplies content", pages: "Pages or page count", acceptance: "How work is accepted" } as const;
type Field = keyof typeof NAMES;
const CHECKS = { deadline: "Deadline: a date, no exact date, or nothing", content: "Who supplies content", pages: "Pages or page count", undecided: "Undecided feature kept open", vague: "Vague look words flagged" } as const;
const CASES = Object.entries(CHECKS) as [keyof typeof CHECKS, string][];
const all = (s: typeof languages.reviewed) => CASES.reduce((n, [k]) => ({ correct: n.correct + s.checks[k].correct, total: n.total + s.checks[k].total }), { correct: 0, total: 0 });
const FIELDS = Object.keys(NAMES) as Field[];

export default function Accuracy() {
  const { model, rules, baseline, total, date } = results;
  const sum = (s: typeof rules, k: "correct" | "missedDetail" | "falseConfirmed") => FIELDS.reduce((n, f) => n + s.fields[f][k], 0);
  const lang = all(languages.reviewed);
  return (
    <main id="main" className="acc wrap">
      <h1>{model ? `Correct in ${sum(model, "correct")} of ${model.posts * 4} checks in English, and ${lang.correct} of ${lang.total} in Hindi and Telugu` : "Accuracy report"}</h1>
      <h2>English requests</h2>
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
      <h2 id="languages">Hindi and Telugu requests</h2>
      <p>{languages.total} requests in both languages, in their own scripts and typed in English letters. The language rules were finished and saved before these requests were written, and these are the results of the first run.</p>
      <div className="scroll" tabIndex={0} role="region" aria-label="Hindi and Telugu results by detail"><table>
        <thead><tr><th scope="col">Detail</th><th scope="col">{languages.model} with our checks</th><th scope="col">Built-in rules only</th></tr></thead>
        <tbody>{CASES.map(([k, name]) => <tr key={k}><th scope="row">{name}</th><td>{languages.reviewed.checks[k].correct} of {languages.reviewed.checks[k].total}</td><td>{languages.rules.checks[k].correct} of {languages.rules.checks[k].total}</td></tr>)}</tbody>
      </table></div>
      <div className="scroll" tabIndex={0} role="region" aria-label="Hindi and Telugu results by script"><table>
        <thead><tr><th scope="col">Written in</th><th scope="col">{languages.model} with our checks</th><th scope="col">Built-in rules only</th></tr></thead>
        <tbody>{Object.entries(languages.reviewed.forms).map(([f, v]) => <tr key={f}><th scope="row">{f}</th><td>{v.correct} of {v.total}</td><td>{languages.rules.forms[f as keyof typeof languages.rules.forms].correct} of {v.total}</td></tr>)}</tbody>
      </table></div>
      <ul>
        <li>These are not real client messages. An AI model ({languages.writer}) wrote each one from a random plan that fixed what it should say, so the labels come from the plan. Real chats are messier and may score lower.</li>
        <li>The writer and the reviewer are both Gemini models, which may make this test easier.</li>
        <li>A native speaker has not checked every request yet.</li>
        <li>The {languages.reviewed.mistakes.length} mistakes: {languages.reviewed.mistakes.map((m) => `${m.id} ${m.check} (${m.got}, should be ${m.want})`).join("; ")}. We later fixed four of them. L10 is still open: it asks whether a date is possible. We do not publish the higher score after the fixes, because the set is no longer unseen.</li>
      </ul>
      <p className="note">Every request is in <a href="https://github.com/mvakash08/briefready/blob/main/eval/language-set.json">the test file</a>. English run on {date}{model ? `, median ${model.medianSeconds} seconds per review` : ""}. Hindi and Telugu run on {languages.date}. Repeat them with <code>npm run eval</code> and <code>npm run eval:languages</code>.</p>
    </main>
  );
}
