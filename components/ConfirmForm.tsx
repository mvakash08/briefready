"use client";
import { useEffect, useRef, useState } from "react";
import { inviteSchema, pack, unpack, type ClientReply, type Invite } from "@/lib/share";
import { TOPIC_LABEL } from "@/lib/types";
import { Icon } from "./icons";

interface Draft { ok: Record<string, "yes" | "no">; fix: Record<string, string>; yes: Record<string, "Yes" | "No">; say: Record<string, string>; name: string }
const EMPTY: Draft = { ok: {}, fix: {}, yes: {}, say: {}, name: "" };

/** The client's page. Everything it needs is in the link, and nothing is sent until the client shares the reply. */
export default function ConfirmForm() {
  const [invite, setInvite] = useState<Invite | null>();
  const [d, setD] = useState<Draft>(EMPTY);
  const [reply, setReply] = useState("");
  const [note, setNote] = useState("");
  const done = useRef<HTMLHeadingElement>(null);
  const key = invite ? `briefready:client:${invite.id}` : "";

  useEffect(() => {
    const read = () => {
      const found = unpack(location.hash.replace(/^#r=/, ""), inviteSchema) ?? null;
      setInvite(found); setReply(""); setD(EMPTY);
      try { const saved = found && localStorage.getItem(`briefready:client:${found.id}`); if (saved) setD({ ...EMPTY, ...JSON.parse(saved) }); } catch { /* start empty */ }
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  useEffect(() => { if (reply) done.current?.focus(); }, [reply]);

  const set = (p: Partial<Draft>) => { const next = { ...d, ...p }; setD(next); setReply(""); setNote(""); try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* not saved, still usable */ } };
  if (invite === undefined) return <p className="cf wrap" role="status">Opening the brief…</p>;
  if (invite === null) return <div className="cf wrap"><h1>This link is not complete</h1><p>Part of it may have been cut off when it was sent. Ask the person who sent it to share it again.</p></div>;

  function finish(e: React.FormEvent) {
    e.preventDefault();
    const points: ClientReply["points"] = {}, answers: ClientReply["answers"] = {};
    for (const p of invite!.points) if (d.ok[p.id]) points[p.id] = d.ok[p.id] === "yes" ? true : (d.fix[p.id] ?? "").trim();
    for (const q of invite!.questions) { const t = [d.yes[q.id], (d.say[q.id] ?? "").trim()].filter(Boolean).join(", "); if (t) answers[q.id] = t; }
    if (!Object.keys(points).length && !Object.keys(answers).length) return setNote("Answer at least one point or question first.");
    const r: ClientReply = { v: 1, id: invite!.id, rid: crypto.randomUUID().replace(/-/g, "").slice(0, 16), name: d.name.trim(), at: new Date().toISOString(), points, answers };
    setReply(`${location.origin}/review#a=${pack(r)}`);
  }
  const message = `My answers for the brief${invite.title ? ` "${invite.title}"` : ""}:\n${reply}`;
  const left = invite.points.filter((p) => !d.ok[p.id]).length + invite.questions.filter((q) => !d.yes[q.id] && !d.say[q.id]?.trim()).length;

  return (
    <form className="cf wrap" onSubmit={finish}>
      <h1>{invite.title ? `Check the brief: ${invite.title}` : "Check your project brief"}</h1>
      <p>{invite.from || "The person building your project"} wants to be sure they understood you. You do not need an account, and you can skip anything.</p>

      {invite.points.length > 0 && <>
        <h2>Did we get this right?</h2>
        {invite.points.length > 1 && <div className="row"><button type="button" className="btn small" onClick={() => set({ ok: { ...d.ok, ...Object.fromEntries(invite.points.filter((p) => !d.ok[p.id]).map((p) => [p.id, "yes" as const])) } })}>Mark the rest as right</button></div>}
        {invite.points.map((p) => (
          <fieldset key={p.id}>
            <legend><small>{TOPIC_LABEL[p.topic]}</small>{p.text}{p.quote && <small>{p.asked ? "We wrote" : "You wrote"}: &ldquo;{p.quote}&rdquo;</small>}{p.agreed && <small>You answered: &ldquo;{p.agreed}&rdquo;</small>}</legend>
            <div className="pick">{(["yes", "no"] as const).map((v) => <label key={v} className={v}><input type="radio" name={`p-${p.id}`} checked={d.ok[p.id] === v} onChange={() => set({ ok: { ...d.ok, [p.id]: v } })} />{v === "yes" ? "Right" : "Not right"}</label>)}</div>
            {d.ok[p.id] === "no" && <label className="more">What should it be?<textarea rows={2} maxLength={1000} value={d.fix[p.id] ?? ""} onChange={(e) => set({ fix: { ...d.fix, [p.id]: e.target.value } })} /></label>}
          </fieldset>))}
      </>}

      {invite.questions.length > 0 && <>
        <h2>Questions for you</h2>
        {invite.questions.map((q) => (
          <fieldset key={q.id}>
            <legend>{q.text}</legend>
            {q.yesNo && <div className="pick">{(["Yes", "No"] as const).map((v) => <label key={v} className={v === "No" ? "no" : ""}><input type="radio" name={`q-${q.id}`} checked={d.yes[q.id] === v} onChange={() => set({ yes: { ...d.yes, [q.id]: v } })} />{v}</label>)}</div>}
            <label className="more">{q.yesNo ? "Anything to add?" : "Your answer"}<textarea rows={2} maxLength={1900} value={d.say[q.id] ?? ""} onChange={(e) => set({ say: { ...d.say, [q.id]: e.target.value } })} /></label>
          </fieldset>))}
      </>}

      {!reply && <div className="end">
        <label className="more">Your name<input value={d.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} placeholder="Optional" autoComplete="name" /></label>
        <p className="help" role="status">{left ? `${left} left. You can leave some empty.` : "Everything is answered."}</p>
        <button className="btn btn-main btn-big">Prepare my reply<Icon name="next" /></button>
        {note && <p className="error" role="alert">{note}</p>}
      </div>}
      {reply && <section className="sent" aria-labelledby="sent-title">
        <h2 id="sent-title" tabIndex={-1} ref={done}>One step left: send your reply</h2>
        <p>Your answers are inside this link. Send it back in the same chat or email.</p>
        <input readOnly value={reply} aria-label="Your reply link" onFocus={(e) => e.target.select()} />
        <div className="row">
          <a className="btn btn-gold" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">Send on WhatsApp</a>
          <button type="button" className="btn" onClick={async () => { try { await navigator.clipboard.writeText(message); setNote("Copied. Now paste it in your chat or email."); } catch { setNote("Copying was blocked. Select the link above and copy it."); } }}><Icon name="copy" />Copy reply</button>
        </div>
        <p role="status">{note}</p>
      </section>}
    </form>
  );
}
