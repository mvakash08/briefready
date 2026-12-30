"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { useRef } from "react";
import { Icon, StateIcon } from "./icons";

gsap.registerPlugin(ScrollTrigger, useGSAP);

function Mark({ k, kind, children }: { k: string; kind: "ok" | "un"; children: React.ReactNode }) {
  return <span className={`hm hm-${kind}`} data-src={k}><i className="ink" aria-hidden="true" /><span>{children}</span></span>;
}

/** The signature moment. Trigger, timing and fallbacks are described in DESIGN.md. */
export default function LiveMarkup() {
  const root = useRef<HTMLElement>(null);

  useGSAP(() => {
    const el = root.current!;
    const all = (s: string) => gsap.utils.toArray<HTMLElement>(s, el);
    const mm = gsap.matchMedia();

    mm.add("(min-width: 960px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)", () => {
      // Distance from each phrase in the chat to its place in the brief, measured without transforms.
      const from = (slot: HTMLElement, axis: "left" | "top") => {
        const src = el.querySelector<HTMLElement>(`[data-src="${slot.dataset.slot}"]`)!;
        return src.getBoundingClientRect()[axis] - slot.getBoundingClientRect()[axis] + (gsap.getProperty(slot, axis === "left" ? "x" : "y") as number);
      };
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: el, start: "top 64px", end: "bottom bottom", scrub: 0.3, invalidateOnRefresh: true },
      });
      all(".ink").forEach((ink, i) => tl.fromTo(ink, { scaleX: 0 }, { scaleX: 1, duration: 0.07 }, 0.02 + i * 0.075));
      all("[data-slot]").forEach((slot, i) => {
        const at = 0.42 + i * 0.065;
        tl.fromTo(slot, { x: () => from(slot, "left"), y: () => from(slot, "top") }, { x: 0, y: 0, duration: 0.14, ease: "power2.inOut" }, at);
        tl.fromTo(slot, { opacity: 0 }, { opacity: 1, duration: 0.02 }, at);
      });
      tl.fromTo(all("[data-late]"), { opacity: 0 }, { opacity: 1, duration: 0.06, stagger: 0.035 }, 0.83);
      document.fonts?.ready.then(() => ScrollTrigger.refresh());
    });

    mm.add("((max-width: 959.98px) or (max-height: 699.98px)) and (prefers-reduced-motion: no-preference)", () => {
      const once = (trigger: string) => ({ trigger: el.querySelector(trigger), start: "top 78%", once: true });
      gsap.fromTo(all(".ink"), { scaleX: 0 }, { scaleX: 1, duration: 0.35, stagger: 0.16, ease: "power2.out", scrollTrigger: once(".hero-chat") });
      gsap.fromTo(all("[data-slot], [data-late]"), { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3, stagger: 0.07, ease: "power2.out", scrollTrigger: once(".hero-brief") });
    });
  }, { scope: root });

  return (
    <section className="hero" ref={root} aria-labelledby="hero-title">
      <div className="hero-stage">
        <div className="hero-head">
          <h1 id="hero-title">Know what the client said before you quote</h1>
          <div>
            <p>Paste a chat or email. BriefReady marks what is confirmed, what is unclear and what nobody mentioned.</p>
            <Link className="btn btn-gold btn-big" href="/review">Review a request<Icon name="next" /></Link>
          </div>
        </div>
        <div className="hero-work">
          <div className="hero-chat">
            <h2>The chat</h2>
            <dl>
              <dt>Client</dt><dd>Need a <Mark k="goal" kind="ok">website for my coaching centre</Mark><br />Something <Mark k="modern" kind="un">modern</Mark></dd>
              <dt>You</dt><dd>Should I <Mark k="pay" kind="un">add online payment</Mark>?</dd>
              <dt>Client</dt><dd>Maybe later. <Mark k="form" kind="ok">Courses, fees and a contact form</Mark> for sure</dd>
              <dt>Client</dt><dd>Must be ready <Mark k="date" kind="un">before admissions start</Mark></dd>
            </dl>
          </div>
          <div className="hero-brief">
            <h2>The brief</h2>
            <div className="hb"><h3><StateIcon status="confirmed" />Confirmed</h3>
              <ul><li><span data-slot="goal">website for my coaching centre</span></li><li><span data-slot="form">Courses, fees and a contact form</span></li></ul></div>
            <div className="hb"><h3><StateIcon status="unclear" />Unclear</h3>
              <ul><li><span data-slot="modern">modern</span></li><li><span data-slot="pay">add online payment</span> <small data-late>your suggestion, not agreed</small></li><li><span data-slot="date">before admissions start</span></li></ul></div>
            <div className="hb"><h3><StateIcon status="missing" />Missing</h3>
              <ul><li><span className="gap" data-late>Who supplies text and images</span></li><li><span className="gap" data-late>How finished work is accepted</span></li></ul></div>
          </div>
        </div>
      </div>
    </section>
  );
}
