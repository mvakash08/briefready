"use client";
import { changeNote, day, describe, KIND_LABEL } from "@/lib/changes";
import { TOPIC_LABEL, type Change, type HistoryEntry } from "@/lib/types";
import { Icon } from "./icons";

interface Props { changes: Change[]; history: HistoryEntry[]; onDecide: (c: Change, accept: boolean) => void; onUndo: (c: Change) => void; onCopy: (text: string, what: string) => void }

export default function ChangeList({ changes, history, onDecide, onUndo, onCopy }: Props) {
  const open = changes.filter((c) => c.state === "open"), done = changes.filter((c) => c.state !== "open");
  return (
    <>
      <div className="panel-top"><p>Later messages are compared with your brief. Nothing changes until you decide.</p>
        {changes.length > 0 && <button className="btn small" onClick={() => onCopy(changeNote(changes), "Change note")}><Icon name="copy" />Copy change note</button>}</div>
      {open.length ? <ul>{open.map((c) => (
        <li className="ch" key={c.id} aria-labelledby={`t-${c.id}`}>
          <h3 id={`t-${c.id}`}>{KIND_LABEL[c.kind]} <small>{TOPIC_LABEL[(c.before ?? c.after)!.topic]}, {day(c.at)}</small></h3>
          <dl className="ba">
            {c.before && <div className="was"><dt>In the brief</dt><dd>{c.before.text}{c.before.quote && c.before.quote.text !== c.before.text && <q>{c.before.quote.text}</q>}</dd></div>}
            <div className="now"><dt>{c.before ? "Now" : "They asked for"}</dt><dd>{c.after?.text ?? "No longer wanted"}{c.quote && c.quote.text !== c.after?.text && <q>{c.quote.text}</q>}</dd></div>
          </dl>
          {(c.note ?? c.after?.reason) && <p className="why">{c.note ?? c.after?.reason}</p>}
          <div className="row">
            <button className="btn btn-main small" onClick={() => onDecide(c, true)}>{c.kind === "new" ? "Add to the brief" : c.kind === "removed" ? "Take it out" : "Use the new one"}</button>
            <button className="btn small" onClick={() => onDecide(c, false)}>{c.kind === "new" ? "Leave it out" : "Keep the brief"}</button>
          </div>
        </li>))}</ul> : <p className="empty">{done.length ? "Every change is decided." : "No changes yet. Paste a later message below to check it against the brief."}</p>}
      {done.length > 0 && <><h2 className="sub">Decided</h2><ul className="done-list">{done.map((c) => (
        <li key={c.id}><span><b>{c.state === "accepted" ? "Accepted" : "Refused"}</b> {describe(c)}</span><button className="btn small" onClick={() => onUndo(c)} aria-label={`Undo: ${describe(c)}`}>Undo</button></li>))}</ul></>}
      {history.length > 0 && <><h2 className="sub">History</h2><ol className="hist">{history.map((h, i) => <li key={i}><time dateTime={h.at}>{day(h.at)}</time><span>{h.text}</span></li>)}</ol></>}
    </>
  );
}
