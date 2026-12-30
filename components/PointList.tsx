"use client";
import { useState } from "react";
import { day } from "@/lib/changes";
import { TOPICS, TOPIC_LABEL, type Point, type Status, type Topic } from "@/lib/types";
import { Icon, StateIcon, STATUS_LABEL } from "./icons";

interface Props { points: Point[]; changed: string[]; picked?: string; names: Record<string, string>; onPick: (id: string) => void; onChange: (p: Point[]) => void; onDismiss: (p: Point) => void; contested: Set<string>; onShowChanges: () => void }
const ORDER: Status[] = ["confirmed", "unclear", "missing"];

function Fill({ point, onSave }: { point: Point; onSave: (text: string) => void }) {
  const [v, setV] = useState("");
  return (
    <form className="fill" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSave(v.trim()); }}>
      <input value={v} onChange={(e) => setV(e.target.value)} aria-label={`What you know about: ${point.text}`} placeholder="Add it if you already know" />
      <button className="btn small" disabled={!v.trim()}>Save</button>
    </form>
  );
}

export default function PointList({ points, changed, picked, names, onPick, onChange, onDismiss, contested, onShowChanges }: Props) {
  const [text, setText] = useState("");
  const [topic, setTopic] = useState<Topic>("features");
  const edit = (id: string, p: Partial<Point>) => onChange(points.map((x) => (x.id === id ? { ...x, ...p, byUser: true, accepted: undefined } : x)));

  return (
    <>
      {ORDER.map((status) => {
        const group = points.filter((p) => p.status === status);
        return (
          <section key={status} className={`group g-${status}`} aria-labelledby={`g-${status}`}>
            <h2 id={`g-${status}`}><StateIcon status={status} />{STATUS_LABEL[status]} <span>{group.length}</span></h2>
            {!group.length && <p className="empty">{status === "confirmed" ? "Nothing is specific enough to confirm yet." : status === "unclear" ? "No unclear wording is left." : "Nothing important is missing."}</p>}
            <ul>
              {group.map((p) => (
                <li key={p.id} id={`point-${p.id}`} className={`pt${picked === p.id ? " on" : ""}`}>
                  <div className="pt-top">
                    <span className="topic">{TOPIC_LABEL[p.topic]}{changed.includes(p.id) && <em>From the reply</em>}</span>
                    {status !== "missing" && <select value={p.status} aria-label={`Status of: ${p.text}`} onChange={(e) => edit(p.id, { status: e.target.value as Status, reason: undefined })}>{ORDER.slice(0, 2).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>}
                    <button className="x" onClick={() => onDismiss(p)} aria-label={`Remove: ${p.text}`} title={status === "missing" ? "Not needed for this project" : "Remove"}><Icon name="close" /></button>
                  </div>
                  {status === "missing" ? <><p className="gap">{p.text}</p><Fill point={p} onSave={(t) => edit(p.id, { text: t, status: "confirmed" })} /></>
                    : <textarea className="pt-text" rows={1} value={p.text} aria-label={`${TOPIC_LABEL[p.topic]}, ${STATUS_LABEL[status]}`} onChange={(e) => edit(p.id, { text: e.target.value })} />}
                  {p.quote && <button className="quote" onClick={() => onPick(p.id)}>&ldquo;{p.quote.text}&rdquo; <span>{names[p.quote.messageId] ?? "Client"}</span></button>}
                  {p.agreement && <p className="agree">{p.status === "confirmed" ? "Client agreed" : "Client answered"}: &ldquo;{p.agreement.text}&rdquo;</p>}
                  {p.accepted && <p className="ok-by">Accepted by the client on {day(p.accepted)}</p>}
                  {contested.has(p.id) && <button className="link flag" onClick={onShowChanges}>A later message says something else. See changes</button>}
                  {p.reason && <p className="why">{p.reason}</p>}
                  {p.byUser && <p className="why">{p.quote ? "Changed by you." : "Added by you. The client has not written this."}</p>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <form className="add" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; onChange([...points, { id: `u-${crypto.randomUUID().slice(0, 8)}`, topic, text: text.trim(), status: "confirmed", byUser: true }]); setText(""); }}>
        <h2>Add a point</h2>
        <label>Topic<select value={topic} onChange={(e) => setTopic(e.target.value as Topic)}>{TOPICS.map((t) => <option key={t} value={t}>{TOPIC_LABEL[t]}</option>)}</select></label>
        <label className="grow">What was agreed<input value={text} onChange={(e) => setText(e.target.value)} /></label>
        <button className="btn small" disabled={!text.trim()}><Icon name="plus" />Add</button>
      </form>
    </>
  );
}
