"use client";
import { unzipSync, strFromU8 } from "fflate";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { buildBrief, checklistText, deliverables, openItems, questionsText, TBC } from "@/lib/brief";
import { decide, describe, findChanges, undo, type RawChange } from "@/lib/changes";
import { applyAnswers } from "@/lib/merge";
import { looksLikeBuilder, maskPrivate, parseRequest } from "@/lib/parse";
import { buildQuestions, SHORT_LIST } from "@/lib/questions";
import { answerLinkSchema, applyClientReply, replyCode, unpack, type Share } from "@/lib/share";
import { SAMPLES } from "@/lib/samples";
import { MAX_CHARS, PROJECT_TYPES, TOPIC_LABEL, TYPE_LABEL, type Change, type Engine, type HistoryEntry, type Message, type Point, type ProjectType, type Question, type ReviewResult, type Role } from "@/lib/types";
import { Icon } from "./icons";
import ChangeList from "./ChangeList";
import PointList from "./PointList";
import ShareLink from "./ShareLink";
import Source from "./Source";

interface Saved {
  raw: string; roles: Record<string, Role>; title: string; messages: Message[]; names: Record<string, string>; points: Point[]; type: ProjectType;
  engine: Engine; notice?: string; done: string[]; dismissed: string[]; sent?: Question[]; draft?: string; changed: string[];
  changes: Change[]; history: HistoryEntry[]; shares: Share[]; applied: string[]; from: string;
}
const KEY = "briefready:v1";
const EMPTY: Saved = { raw: "", roles: {}, title: "", messages: [], names: {}, points: [], type: "website", engine: "rules", done: [], dismissed: [], changed: [], changes: [], history: [], shares: [], applied: [], from: "" };
const TABS = ["points", "questions", "changes", "brief"] as const;
type Tab = (typeof TABS)[number];

async function post<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try { res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); }
  catch { throw new Error("The server could not be reached. Your text is still here. Check your connection and try again."); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "The review did not finish. Your text is still here. Try again.");
  return data as T;
}

export default function Workspace() {
  const [s, setS] = useState<Saved>(EMPTY);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("points");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [said, setSaid] = useState("");
  const [picked, setPicked] = useState<string>();
  const [reply, setReply] = useState("");
  const [mask, setMask] = useState(true);
  const [canSave, setCanSave] = useState(true);
  const clearBox = useRef<HTMLDialogElement>(null);
  const results = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef(false);
  const patch = (p: Partial<Saved>) => setS((o) => ({ ...o, ...p }));

  // Before paint, so a saved review never flashes the empty form after a link click.
  useLayoutEffect(() => {
    // Keeps anything typed before the page finished loading.
    const typed = (document.getElementById("raw") as HTMLTextAreaElement | null)?.value;
    let start = EMPTY;
    try { const v = localStorage.getItem(KEY); if (v) setS(start = { ...EMPTY, ...JSON.parse(v) }); else if (typed) patch({ raw: typed }); } catch { /* unreadable or blocked: start empty */ }
    const code = replyCode(location.hash);
    if (code) { openReply(code, start); history.replaceState(null, "", location.pathname); }
    delete document.documentElement.dataset.saved;
    setReady(true);
  }, []);
  useEffect(() => {
    // A reply link opened while this page is already open changes only the address.
    const onHash = () => { const code = replyCode(location.hash); if (code) { setError(""); openReply(code, s); history.replaceState(null, "", location.pathname); } };
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  });
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => { try { if (s.raw || s.points.length) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); setCanSave(true); } catch { setCanSave(false); } }, 250);
    return () => clearTimeout(t);
  }, [s, ready]);
  useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(""), 5000); return () => clearTimeout(t); }, [said]);

  const parsed = useMemo(() => parseRequest(s.raw), [s.raw]);
  const roleOf = (n: string, senders = parsed.senders): Role => s.roles[n] ?? (senders.length > 1 && (looksLikeBuilder(n) || (n !== senders[0] && !senders.some(looksLikeBuilder))) ? "builder" : "client");
  const questions = useMemo(() => buildQuestions(s.points.filter((p) => !s.changes.some((c) => c.state === "open" && c.pointId === p.id))), [s.points, s.changes]);
  const generated = useMemo(() => buildBrief(s.points, s.type, s.title, s.changes), [s.points, s.type, s.title, s.changes]);
  const reviewed = s.messages.length > 0;
  const tooLong = s.raw.length > MAX_CHARS;
  const noClient = parsed.senders.length > 0 && !parsed.senders.some((n) => roleOf(n) === "client");

  useEffect(() => { if (focusNext.current && reviewed) { focusNext.current = false; results.current?.focus(); } }, [reviewed]);

  async function review(e: React.FormEvent) {
    e.preventDefault();
    if (!s.raw.trim()) return setError("Paste a request first, or try one of the examples.");
    if (tooLong || noClient) return;
    setBusy("review"); setError("");
    try {
      const names: Record<string, string> = {};
      const messages = parsed.lines.map((l, i): Message => { const id = `m${i + 1}`; names[id] = l.sender; return { id, role: roleOf(l.sender), text: mask ? maskPrivate(l.text).text : l.text, round: 0 }; });
      const r = await post<ReviewResult>("/api/review", { messages });
      setS((o) => ({ ...EMPTY, raw: o.raw, roles: o.roles, title: o.title, from: o.from, history: [{ at: new Date().toISOString(), text: `First review: ${r.points.filter((p) => p.status === "confirmed").length} confirmed, ${r.points.filter((p) => p.status !== "confirmed").length} to be confirmed.` }], messages, names, points: r.points, type: r.projectType, engine: r.engine, notice: r.notice }));
      setTab("points"); setPicked(undefined); setReply("");
      setSaid(`Review ready. ${r.points.filter((p) => p.status === "confirmed").length} confirmed, ${r.points.filter((p) => p.status !== "confirmed").length} to be confirmed.`);
      focusNext.current = true;
    } catch (x) { setError((x as Error).message); } finally { setBusy(""); }
  }

  async function addReply(e: React.FormEvent) {
    e.preventDefault();
    const asked = (s.sent ?? questions).slice(0, 60);
    if (!reply.trim()) return setError("Paste the client's reply first.");
    const code = replyCode(reply);
    if (code) { setError(""); if (openReply(code, s)) setReply(""); return; }
    if (reply.length > MAX_CHARS) return setError("This reply is too long. Paste only the answers.");
    setBusy("reply"); setError("");
    try {
      const round = Math.max(...s.messages.map((m) => m.round)) + 1;
      const p = parseRequest(reply);
      const names = { ...s.names };
      const added = p.lines.map((l, i): Message => { const id = `r${round}-${i + 1}`; names[id] = p.kind === "text" ? "Client" : l.sender; return { id, role: p.kind === "text" ? "client" : roleOf(l.sender, p.senders), text: mask ? maskPrivate(l.text).text : l.text, round }; });
      const open = asked.map((q) => ({ id: q.id, question: q.text, topic: s.points.find((x) => q.pointIds.includes(x.id))?.topic ?? "goal" as const }));
      const r = await post<{ answers: Parameters<typeof applyAnswers>[3]; changes: RawChange[] }>("/api/reply", { messages: added, projectType: s.type, open, points: s.points.filter((x) => x.status === "confirmed").map(({ id, topic, text }) => ({ id, topic, text })) });
      const at = new Date().toISOString();
      const out = applyAnswers(s.points, open, Object.fromEntries(asked.map((q) => [q.id, q.pointIds])), r.answers, added, s.type);
      const answeredBy = out.points.filter((x) => out.changed.includes(x.id) && x.quote).map((x) => x.quote!);
      const { changes, fills } = findChanges(r.changes ?? [], out.points, added, answeredBy, round, at);
      const points = [...out.points.filter((x) => !(x.status === "missing" && (s.dismissed.includes(x.topic) || fills.some((f) => f.topic === x.topic)))), ...fills];
      const changed = [...out.changed, ...fills.map((f) => f.id)];
      const settled = changed.filter((id) => points.find((x) => x.id === id)?.status === "confirmed").length;
      const summary = [changed.length ? `${settled} ${settled === 1 ? "point" : "points"} confirmed by the reply. ${changed.length - settled} still unclear.` : "", changes.length ? `${changes.length} ${changes.length === 1 ? "change needs" : "changes need"} your decision.` : ""].filter(Boolean).join(" ") || "The reply was added. It did not answer an open question or change the brief.";
      patch({ messages: [...s.messages, ...added], names, points, changed, changes: [...s.changes, ...changes], history: [...s.history, { at, text: `Reply ${round}: ${summary}` }] });
      setReply(""); setTab(changes.length ? "changes" : "points");
      setSaid(summary);
    } catch (x) { setError((x as Error).message); } finally { setBusy(""); }
  }

  /** Opens a client's reply link. Works from the state it is given, because it can run before the first render. */
  function openReply(code: string, from: Saved): boolean {
    const r = unpack(code, answerLinkSchema);
    if (!r) { setError("This reply link is not complete. Ask your client to send it again."); return false; }
    const share = from.shares.find((x) => x.id === r.id);
    if (!share) { setError("This reply belongs to a brief that is not saved in this browser. Open it in the browser where you made the brief."); return false; }
    if (from.applied.includes(r.rid)) { setSaid("This reply is already in your brief."); return true; }
    const round = Math.max(0, ...from.messages.map((m) => m.round)) + 1;
    const out = applyClientReply(from.points, share, r, from.type, round);
    const names = { ...from.names, ...Object.fromEntries(out.messages.map((m) => [m.id, r.name || "Client"])) };
    const text = [`${r.name || "The client"} accepted ${out.accepted} of ${share.points.length} points and answered ${out.answered} of ${share.questions.length} questions.`,
      out.rejected ? `${out.rejected} ${out.rejected === 1 ? "point was" : "points were"} not right.` : "", out.outdated ? `${out.outdated} ${out.outdated === 1 ? "answer was" : "answers were"} about older wording and not used.` : ""].filter(Boolean).join(" ");
    setS({ ...from, names, messages: [...from.messages, ...out.messages], points: out.points.filter((x) => !(x.status === "missing" && from.dismissed.includes(x.topic))), changed: out.changed,
      changes: [...from.changes, ...out.changes], applied: [...from.applied, r.rid], history: [...from.history, { at: r.at, text }] });
    setTab(out.changes.length ? "changes" : "points"); setSaid(text);
    return true;
  }

  function settle(c: Change, accept: boolean) {
    const at = new Date().toISOString();
    setS((o) => ({ ...o, points: decide(o.points, c, accept), changes: o.changes.map((x) => (x.id === c.id ? { ...x, state: accept ? "accepted" : "refused", decidedAt: at } : x)), history: [...o.history, { at, text: `You ${accept ? "accepted" : "refused"}: ${describe(c)}` }] }));
    setSaid(accept ? "The brief was updated." : "The brief stays as it was.");
  }
  function takeBack(c: Change) {
    setS((o) => ({ ...o, points: undo(o.points, c), changes: o.changes.map((x) => (x.id === c.id ? { ...x, state: "open", decidedAt: undefined } : x)), history: [...o.history, { at: new Date().toISOString(), text: `You took back a decision: ${describe(c)}` }] }));
    setSaid("The decision was taken back.");
  }

  async function openFile(file?: File) {
    if (!file) return;
    setError("");
    try {
      if (file.size > 25_000_000) throw 0;
      let text: string;
      if (/\.zip$/i.test(file.name)) {
        const files = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: (f) => /\.txt$/i.test(f.name) && f.originalSize < 5_000_000 });
        const first = Object.values(files)[0];
        if (!first) throw 0;
        text = strFromU8(first);
      } else text = await file.text();
      patch({ raw: text, roles: {} });
      setSaid(`${file.name} opened.`);
    } catch { setError("That file could not be opened. Use a WhatsApp export (.zip or .txt) or a plain text file."); }
  }

  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); setSaid(`${what} copied.`); }
    catch { setError("Your browser blocked copying. Select the text and copy it by hand."); }
  }
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([s.draft ?? generated], { type: "text/markdown" }));
    a.download = `${(s.title || "project-brief").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project-brief"}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function tabKey(e: React.KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length];
    setTab(next); document.getElementById(`tab-${next}`)?.focus();
  }
  function pick(id: string, from: "source" | "list") {
    setPicked(id);
    if (from === "source") setTab("points");
    const target = from === "source" ? `point-${id}` : `mark-${id}`;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" })));
  }

  const status = <><p className="toast" role="status">{said}</p>{error && <p className="error" role="alert">{error}</p>}</>;
  if (!reviewed) return (
    <form className="intake wrap" onSubmit={review}>
      <div className="intake-main">
        <h1>Paste the client&rsquo;s request</h1>
        <label htmlFor="raw">Chat, email or job post</label>
        <textarea id="raw" value={s.raw} onChange={(e) => { patch({ raw: e.target.value }); setError(""); }} aria-describedby="raw-help" spellCheck={false} placeholder={"Client: Need a website for my coaching centre\nMe: Should I add online payment?"} />
        <p id="raw-help" className={tooLong ? "help bad" : "help"}>{tooLong ? `This is ${(s.raw.length - MAX_CHARS).toLocaleString("en-IN")} characters too long. Keep only the messages about this project.` : `${s.raw.length.toLocaleString("en-IN")} of ${MAX_CHARS.toLocaleString("en-IN")} characters`}</p>
        <button className="btn btn-main btn-big" disabled={!!busy || tooLong || noClient}>{busy ? "Reviewing\u2026" : <>Review this request<Icon name="next" /></>}</button>
        {status}
      </div>
      <div className="intake-side">
        {s.raw.trim() && parsed.senders.length > 1 && (
          <fieldset className="who">
            <legend>Who is who?</legend>
            <p>Only the client can confirm something.</p>
            {parsed.senders.map((n) => (
              <div key={n}><span>{n}</span>
                {(["client", "builder"] as const).map((r) => <label key={r}><input type="radio" name={`role-${n}`} checked={roleOf(n) === r} onChange={() => patch({ roles: { ...s.roles, [n]: r } })} />{r === "client" ? "Client" : "My side"}</label>)}
              </div>
            ))}
            {noClient && <p className="bad">Mark at least one person as the client.</p>}
          </fieldset>
        )}
        <section><h2>Open a file</h2><p>Use a WhatsApp chat export (.zip) or a text file.</p>
          <label className="btn file"><Icon name="up" />Choose file<input type="file" accept=".txt,.zip,text/plain,application/zip" onChange={(e) => { openFile(e.target.files?.[0]); e.target.value = ""; }} /></label></section>
        <section><h2>Try an example</h2><div className="row">{SAMPLES.map((x) => <button type="button" className="btn small" key={x.id} onClick={() => { patch({ raw: x.text, roles: {} }); setError(""); }}>{x.name}</button>)}</div></section>
        <section><h2>Before you paste</h2>
          <p>Message text is sent to a language model outside this site. Remove passwords, payment details and anything private.</p>
          <label className="check"><input type="checkbox" checked={mask} onChange={(e) => setMask(e.target.checked)} />Hide phone numbers and email addresses first</label></section>
      </div>
    </form>
  );

  const undecided = s.changes.filter((c) => c.state === "open");
  const open = openItems(s.points), ready4 = deliverables(s.points);
  return (
    <div className="work">
      <div className="work-head">
        <div>
          <h1 tabIndex={-1} ref={results}>{open.length ? `Draft brief, ${open.length} to confirm` : undecided.length ? "Draft brief" : "Every point is confirmed"}{undecided.length > 0 && `, ${undecided.length} ${undecided.length === 1 ? "change" : "changes"} to decide`}</h1>
          <p>{s.engine === "rules" ? "Read by the built-in rules." : `Read by ${s.engine === "claude" ? "Claude" : "Gemini"}, then checked by rules.`} Check each point yourself. {canSave ? "Saved in this browser only." : "This browser blocked saving, so copy your brief before you leave."}</p>
          {s.notice && <p className="notice">{s.notice}</p>}
        </div>
        <div className="row">
          <button className="btn small" onClick={() => { if (!(s.messages.some((m) => m.round > 0) || s.applied.length) || confirm("Reviewing the request again removes the replies, changes and history. Continue?")) patch({ messages: [], points: [] }); }}>Edit request</button>
          <button className="btn small" onClick={() => clearBox.current?.showModal()}>Clear</button>
        </div>
      </div>
      {status}
      <div className="split">
        <Source messages={s.messages} names={s.names} points={s.points} picked={picked} onPick={(id) => pick(id, "source")} />
        <div className="desk">
          <div role="tablist" aria-label="Review" className="tabs" onKeyDown={tabKey}>
            {TABS.map((t) => <button key={t} role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls={`panel-${t}`} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}>{t === "points" ? "Points" : t === "questions" ? `Questions (${questions.length})` : t === "changes" ? (undecided.length ? `Changes (${undecided.length})` : "Changes") : "Brief"}</button>)}
          </div>

          <div role="tabpanel" id="panel-points" aria-labelledby="tab-points" hidden={tab !== "points"}>
            <PointList points={s.points} changed={s.changed} picked={picked} names={s.names} contested={new Set(undecided.flatMap((c) => c.pointId ?? []))} onShowChanges={() => setTab("changes")} onPick={(id) => pick(id, "list")}
              onChange={(points) => patch({ points })} onDismiss={(p) => patch({ points: s.points.filter((x) => x.id !== p.id), dismissed: p.status === "missing" ? [...s.dismissed, p.topic] : s.dismissed })} />
          </div>

          <div role="tabpanel" id="panel-questions" aria-labelledby="tab-questions" hidden={tab !== "questions"}>
            <ShareLink messages={s.messages} points={s.points} questions={questions} title={s.title} from={s.from} onFrom={(from) => patch({ from })} onShare={(x) => setS((o) => ({ ...o, shares: [...o.shares.slice(-9), x], history: [...o.history, { at: x.at, text: `You made a client link with ${x.points.length} points and ${x.questions.length} questions.` }] }))} onCopy={copy} />
            {questions.length ? <>
              <h2 className="q-title">Or send the questions as a message</h2>
              <div className="panel-top"><p>Most important first. Send them yourself, then paste the answer below.</p>
                <button className="btn btn-main small" onClick={() => { const list = questions.slice(0, SHORT_LIST); patch({ sent: list }); copy(questionsText(list), "Questions"); }}><Icon name="copy" />Copy {questions.length > SHORT_LIST ? `first ${SHORT_LIST}` : "questions"}</button></div>
              <ol className="qs">{questions.map((q, i) => <li key={q.id} className={i >= SHORT_LIST ? "later" : ""}><span>{q.text}</span><small>{q.priority === 1 ? "Needed before a quote" : q.priority === 2 ? "Affects cost or scope" : "Can wait"}</small></li>)}</ol>
              {questions.length > SHORT_LIST && <button className="btn small" onClick={() => { patch({ sent: questions }); copy(questionsText(questions), "All questions"); }}><Icon name="copy" />Copy all {questions.length}</button>}
            </> : <p className="empty">Nothing is open. The brief is ready to share.</p>}
          </div>

          <div role="tabpanel" id="panel-changes" aria-labelledby="tab-changes" hidden={tab !== "changes"}>
            <ChangeList changes={s.changes} history={s.history} onDecide={settle} onUndo={takeBack} onCopy={copy} />
          </div>

          <form className="reply" onSubmit={addReply} hidden={tab !== "questions" && tab !== "changes"}>
            <h2>Add a reply or a later message</h2>
            <label htmlFor="reply">Reply, in any form, or the link your client sent back.</label>
            <textarea id="reply" rows={5} value={reply} onChange={(e) => setReply(e.target.value)} placeholder={"1. 15 January\n2. My brother will send the photos\nAlso, can we add a blog?"} />
            <button className="btn btn-main" disabled={!!busy}>{busy === "reply" ? "Comparing with the brief\u2026" : "Update the brief"}</button>
          </form>

          <div role="tabpanel" id="panel-brief" aria-labelledby="tab-brief" hidden={tab !== "brief"}>
            <div className="fields">
              <label>Project name<input value={s.title} maxLength={120} onChange={(e) => patch({ title: e.target.value })} placeholder="Project brief" /></label>
              <label>Type<select value={s.type} onChange={(e) => patch({ type: e.target.value as ProjectType })}>{PROJECT_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</select></label>
            </div>
            <label htmlFor="brief" className="lab">Brief. Edit anything here before you share it.</label>
            <textarea id="brief" className="doc" value={s.draft ?? generated} onChange={(e) => patch({ draft: e.target.value })} />
            {s.draft !== undefined && <p className="notice">You edited this text, so later changes to points are not added. <button className="link" onClick={() => patch({ draft: undefined })}>Rebuild from points</button></p>}
            <div className="row"><button className="btn btn-main small" onClick={() => copy(s.draft ?? generated, "Brief")}><Icon name="copy" />Copy brief</button><button className="btn small" onClick={download}><Icon name="down" />Download</button></div>

            <div className="panel-top list-head"><h2>Deliverables checklist</h2><button className="btn small" onClick={() => copy(checklistText(s.points, s.done), "Checklist")}><Icon name="copy" />Copy checklist</button></div>
            {ready4.length ? <ul className="checks">{ready4.map((p) => <li key={p.id}><label><input type="checkbox" checked={s.done.includes(p.id)} onChange={() => patch({ done: s.done.includes(p.id) ? s.done.filter((x) => x !== p.id) : [...s.done, p.id] })} /><span>{p.text}</span></label></li>)}</ul> : <p className="empty">No deliverable is confirmed yet. Send the questions first.</p>}
            {open.length > 0 && <><h3 className="tbc">{TBC}</h3><ul className="tbc-list">{open.map((p) => <li key={p.id}><b>{TOPIC_LABEL[p.topic]}</b> {p.quote ? <>&ldquo;{p.quote.text}&rdquo;</> : p.text}</li>)}</ul></>}
          </div>
        </div>
      </div>
      <dialog ref={clearBox} aria-labelledby="clear-title">
        <h2 id="clear-title">Clear this request and brief?</h2>
        <p>They are saved only in this browser, so this cannot be undone.</p>
        <form method="dialog" className="row"><button className="btn">Keep</button><button className="btn btn-red" onClick={() => { setS(EMPTY); setReply(""); setError(""); setSaid("Request and brief cleared."); }}>Clear everything</button></form>
      </dialog>
    </div>
  );
}
