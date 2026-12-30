"use client";
import { useState } from "react";
import { makeInvite, pack, type Share } from "@/lib/share";
import type { Message, Point, Question } from "@/lib/types";
import { Icon } from "./icons";

interface Props { messages: Message[]; points: Point[]; questions: Question[]; title: string; from: string; onFrom: (v: string) => void; onShare: (s: Share) => void; onCopy: (text: string, what: string) => void }

/** Lets the client answer on their own page instead of in a long chat message. */
export default function ShareLink({ messages, points, questions, title, from, onFrom, onShare, onCopy }: Props) {
  // The link belongs to the brief it was made from, so it disappears when the brief changes.
  const key = JSON.stringify([points.map((p) => [p.id, p.text, p.status]), title, from]);
  const [made, setMade] = useState({ key: "", url: "" });
  const url = made.key === key ? made.url : "";
  function create() {
    const { invite, share } = makeInvite(points, questions, title, from, crypto.randomUUID().replace(/-/g, "").slice(0, 16), new Date().toISOString(), messages);
    onShare(share);
    setMade({ key, url: `${location.origin}/confirm#r=${pack(invite)}` });
  }
  const message = `Hi, please check this short brief and answer the open questions before I send a quote. No sign-up needed:\n${url}`;
  return (
    <section className="share" aria-labelledby="share-title">
      <h2 id="share-title">Send your client one link</h2>
      <p>They accept or correct each confirmed point and answer the questions on their phone. They send back a link that fills in your brief.</p>
      <label>Your name, shown to the client<input value={from} maxLength={80} onChange={(e) => onFrom(e.target.value)} placeholder="Optional" /></label>
      {url ? <>
        <label>Link for your client<input readOnly value={url} onFocus={(e) => e.target.select()} /></label>
        <div className="row">
          <button className="btn btn-main small" onClick={() => onCopy(message, "Message with the link")}><Icon name="copy" />Copy message</button>
          <a className="btn small" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">Open WhatsApp</a>
          <a className="btn small" href={url} target="_blank" rel="noreferrer">See what they see</a>
        </div>
        <p className="help">The brief is inside the link itself and is not stored on a server. Anyone who has the link can read it.</p>
        {url.length > 7000 && <p className="notice">This link is very long. If your chat app cuts it, send it by email.</p>}
      </> : <div className="row"><button className="btn btn-main" onClick={create}>Create the link<Icon name="next" /></button></div>}
    </section>
  );
}
