import { describe, expect, it, vi } from "vitest";
import { buildBrief, checklistText, questionsText } from "@/lib/brief";
import { finalize, judge, type RawPoint } from "@/lib/finalize";
import { allowed } from "@/lib/guard";
import { applyAnswers } from "@/lib/merge";
import { maskPrivate, parseRequest } from "@/lib/parse";
import { buildQuestions } from "@/lib/questions";
import { locate } from "@/lib/quote";
import { askModel } from "@/lib/providers";
import { answerSchema } from "@/lib/providers/schema";
import { answersByRules, readByRules, sentences } from "@/lib/rules";
import type { Message, Role } from "@/lib/types";
import { findVague, hasExactTime } from "@/lib/wording";

const msg = (id: string, text: string, role: Role = "client", round = 0): Message => ({ id, role, text, round });
const raw = (p: Partial<RawPoint>): RawPoint => ({ topic: "features", text: "x", quote: "", messageId: "m1", status: "confirmed", reason: "", agreementQuote: "", ...p });

describe("quote checker", () => {
  it("returns the original characters, not the reader's", () => {
    const m = msg("m1", "We need  a\ncontact \u201cform\u201d today");
    const hit = locate('Need a contact "form"', m)!;
    expect(hit.text).toBe("need  a\ncontact \u201cform\u201d");
    expect(m.text.slice(hit.start, hit.end)).toBe(hit.text);
  });
  it("finds nothing for invented or empty words", () => {
    expect(locate("online payments", msg("m1", "a contact form"))).toBeUndefined();
    expect(locate('"."', msg("m1", "a."))).toBeUndefined();
  });
});

describe("status rules", () => {
  it("never confirms a quote that is not in the request", () => {
    const r = judge(raw({ quote: "five pages" }), [msg("m1", "a website")], "p1");
    expect(r.point.status).toBe("unclear");
    expect(r.point.quote).toBeUndefined();
    expect(r.rejected).toBe(true);
  });
  it("keeps a builder's suggestion open until the client agrees", () => {
    const ask = msg("m1", "Should I add online payment?", "builder");
    const point = raw({ quote: "add online payment" });
    expect(judge(point, [ask, msg("m2", "Need it by Friday")], "p").point.kind).toBe("suggestion");
    expect(judge({ ...point, agreementQuote: "Maybe later" }, [ask, msg("m2", "Maybe later")], "p").point.status).toBe("unclear");
    const yes = judge({ ...point, agreementQuote: "Yes please" }, [ask, msg("m2", "Yes please")], "p").point;
    expect(yes.status).toBe("confirmed");
    expect(yes.agreement?.text).toBe("Yes please");
  });
  it("records a refused suggestion as not included, even if the reader calls it confirmed", () => {
    const list = [msg("m1", "Add a blog?", "builder"), msg("m2", "No, we don't want that")];
    expect(judge(raw({ text: "Add a blog", quote: "Add a blog", agreementQuote: "No, we don't want that" }), list, "p").point).toMatchObject({ topic: "constraint", text: "Not included: Add a blog" });
  });
  it("does not accept agreement given before the suggestion", () => {
    const list = [msg("m1", "Yes"), msg("m2", "Add a blog?", "builder")];
    expect(judge(raw({ quote: "Add a blog", messageId: "m2", agreementQuote: "Yes" }), list, "p").point.status).toBe("unclear");
  });
  it("overrides a reader that confirms vague style, soft dates or undecided items", () => {
    expect(judge(raw({ topic: "design", quote: "modern" }), [msg("m1", "Something modern")], "p").point.status).toBe("unclear");
    expect(judge(raw({ topic: "deadline", quote: "before admissions start" }), [msg("m1", "ready before admissions start")], "p").point.kind).toBe("date");
    expect(judge(raw({ quote: "maybe a blog" }), [msg("m1", "maybe a blog")], "p").point.status).toBe("unclear");
  });
  it("drops numbers the client did not write", () => {
    expect(judge(raw({ text: "A site with 5 pages", quote: "a few webpages" }), [msg("m1", "a few webpages")], "p").point.text).toBe("a few webpages");
  });
  it("keeps every part when one sentence is split into several points", () => {
    const quote = "Courses, fees and a contact form";
    const { points } = finalize(["Include courses", "Show fees", "Contact form"].map((text) => raw({ text, quote })), [msg("m1", quote)], "website");
    expect(points.filter((p) => p.status === "confirmed").map((p) => p.text)).toEqual([quote]);
  });
  it("flags vague words the reader skipped and lists what is absent", () => {
    const { points } = finalize([], [msg("m1", "Build a modern website quickly")], "website");
    expect(points.filter((p) => p.status === "unclear").map((p) => p.quote!.text)).toEqual(["modern", "quickly"]);
    expect(points.filter((p) => p.status === "missing").map((p) => p.topic)).toContain("acceptance");
    expect(points.some((p) => p.status === "confirmed")).toBe(false);
  });
});

describe("fixes from live runs", () => {
  it("shows the client's words when a reader shortens them, but never confirms them", () => {
    const { points, rejectedQuotes } = finalize([raw({ topic: "goal", text: "Build a website", quote: "Build a website" })], [msg("m1", "Build a modern website quickly")], "website");
    expect(points.find((p) => p.topic === "goal")).toMatchObject({ status: "unclear", text: "Build a modern website", quote: { text: "Build a modern website" } });
    expect(points.filter((p) => p.topic === "design" && p.status === "unclear").map((p) => p.quote?.text)).toEqual(["modern"]);
    expect(rejectedQuotes).toBe(1);
  });
  it("does not stretch a shortened quote across unrelated words", () => {
    const { point } = judge(raw({ quote: "need payments" }), [msg("m1", "We need a site with five pages and later on payments")], "p1");
    expect(point.quote).toBeUndefined();
  });
  it("records 'skip the ...' as a refusal, and 'leave it to you' as nothing of the kind", () => {
    const old = { id: "s1", topic: "features" as const, text: "Add online payment", status: "unclear" as const, kind: "suggestion" as const };
    const go = (text: string) => applyAnswers([old], [{ id: "q1", topic: "features", question: "Payment?" }], { q1: ["s1"] }, [{ openId: "q1", text, quote: text, settled: true }], [msg("r1", text, "client", 1)], "other").points;
    expect(go("Skip the payment thing")).toContainEqual(expect.objectContaining({ topic: "constraint", status: "confirmed", text: "Not included: Add online payment" }));
    expect(go("I will leave it to you").some((p) => p.topic === "constraint")).toBe(false);
  });
  it("keeps titles such as Dr. with the name", () => {
    expect(sentences("Dr. Thomas will approve it. Thanks.")).toEqual(["Dr. Thomas will approve it.", "Thanks."]);
  });
  it("tries a busy model again, but not a rejected key", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", ""); vi.stubEnv("GEMINI_API_KEY", "test"); vi.stubEnv("BRIEFREADY_ENGINE", "");
    vi.useFakeTimers(); vi.spyOn(console, "error").mockImplementation(() => {});
    const ok = Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"answers":[],"changes":[]}' }] } }] });
    const busy = vi.fn().mockResolvedValueOnce(new Response("", { status: 429 })).mockResolvedValueOnce(new Response("", { status: 503 })).mockResolvedValueOnce(ok);
    vi.stubGlobal("fetch", busy);
    const answer = askModel("s", {}, answerSchema);
    await vi.runAllTimersAsync();
    expect(await answer).toEqual({ answers: [], changes: [] });
    const denied = vi.fn().mockResolvedValue(new Response("", { status: 403 }));
    vi.stubGlobal("fetch", denied);
    expect(await askModel("s", {}, answerSchema)).toBeUndefined();
    expect(denied).toHaveBeenCalledTimes(1);
    vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks();
  });
});

describe("parser", () => {
  it("reads WhatsApp exports from Android and iPhone", () => {
    const a = parseRequest("25/12/26, 10:14 am - Messages are end-to-end encrypted.\n25/12/26, 10:15 am - Ravi: Need a site\nwith a form\n25/12/26, 10:16 am - Me: Ok");
    expect(a.lines).toEqual([{ sender: "Ravi", text: "Need a site\nwith a form" }, { sender: "Me", text: "Ok" }]);
    const b = parseRequest("\u200e[25/12/26, 10:15:02\u202fAM] Ravi: Need a site\n[25/12/26, 10:16:02\u202fAM] Asha: Ok");
    expect(b.senders).toEqual(["Ravi", "Asha"]);
    const c = parseRequest("Messages and calls are end-to-end encrypted. No one outside of this chat can read them.\n[12/3/26, 1:23:36 AM] Ravi: Need a site\n[12/3/26, 1:24:00 AM] Asha: Ok");
    expect(c.lines).toEqual([{ sender: "Ravi", text: "Need a site" }, { sender: "Asha", text: "Ok" }]);
  });
  it("does not mistake headings for people", () => {
    expect(parseRequest("Pages: Home, About\nBudget: 5000").kind).toBe("text");
  });
  it("reads an email and keeps its subject", () => {
    const e = parseRequest("From: Ravi K <r@x.com>\nSubject: New site\n\nPlease build it.");
    expect(e).toMatchObject({ kind: "email", senders: ["Ravi K"] });
    expect(e.lines[0].text).toContain("New site");
  });
  it("hides phone numbers and emails but keeps prices and dates", () => {
    const r = maskPrivate("Call +91 98765 43210 or a@b.co. Budget 12,500 to 37,500 by 2026-12-25");
    expect(r.text).toBe("Call [phone hidden] or [email hidden]. Budget 12,500 to 37,500 by 2026-12-25");
    expect(r.hidden).toBe(2);
  });
});

describe("wording", () => {
  it("knows exact time from soft time", () => {
    for (const t of ["by 15 January", "within 3 weeks", "2026-12-25", "in two months"]) expect(hasExactTime(t), t).toBe(true);
    for (const t of ["soon", "before Diwali", "this month"]) expect(hasExactTime(t), t).toBe(false);
  });
  it("matches whole words only", () => expect(findVague("modernisation, non-simple")).toEqual([]));
});

describe("questions, brief and reply", () => {
  const first = [msg("m1", "Need a website with a contact form. Something modern. Need it ASAP")];
  const read = readByRules(first);
  const { points } = finalize(read.points, first, read.projectType);
  const questions = buildQuestions(points);

  it("covers every open point exactly once, most important first", () => {
    const ids = questions.flatMap((x) => x.pointIds).sort();
    expect(ids).toEqual(points.filter((p) => p.status !== "confirmed").map((p) => p.id).sort());
    expect(questions.map((x) => x.priority)).toEqual([...questions.map((x) => x.priority)].sort());
  });
  it("writes unconfirmed points only as To be confirmed", () => {
    const brief = buildBrief(points, "website", "Site");
    for (const p of points.filter((x) => x.status !== "confirmed" && x.quote)) expect(brief).toMatch(new RegExp(`To be confirmed: .*${p.quote!.text.slice(0, 12)}`));
    expect(checklistText(points, [])).toContain("To be confirmed");
    expect(questionsText(questions)).toContain("1. ");
  });
  it("closes open points from a numbered reply, and leaves vague answers open", () => {
    const open = questions.map((x) => ({ id: x.id, topic: points.find((p) => p.id === x.pointIds[0])!.topic, question: x.text }));
    const map = Object.fromEntries(questions.map((x) => [x.id, x.pointIds]));
    const n = (t: string) => open.findIndex((o) => o.topic === t) + 1;
    const reply = [msg("r1", `${n("deadline")}. 15 January\n${n("content")}. not sure yet`, "client", 1)];
    const out = applyAnswers(points, open, map, answersByRules(open, reply), reply, "website");
    expect(out.points.find((p) => p.topic === "deadline")).toMatchObject({ status: "confirmed", quote: { text: "15 January" } });
    expect(out.points.find((p) => p.topic === "content")!.status).toBe("unclear");
  });
  it("ignores an answer that is not in the reply", () => {
    const open = [{ id: "q", topic: "deadline" as const, question: "?" }];
    const target = points.find((p) => p.topic === "deadline")!;
    const out = applyAnswers(points, open, { q: [target.id] }, [{ openId: "q", text: "1 March", quote: "1 March", settled: true }], [msg("r1", "Hello", "client", 1)], "website");
    expect(out.changed).toEqual([]);
  });
  it("reads a plain yes or no against the suggestion it answers", () => {
    const s = { id: "s", topic: "features" as const, text: "Add online payment", status: "unclear" as const, kind: "suggestion" as const };
    const open = [{ id: "q", topic: "features" as const, question: "?" }];
    const go = (t: string) => applyAnswers([s], open, { q: ["s"] }, [{ openId: "q", text: t, quote: t, settled: true }], [msg("r1", t, "client", 1)], "other").points[0];
    expect(go("Yes")).toMatchObject({ status: "confirmed", topic: "features", text: "Add online payment" });
    for (const t of ["No", "We don't need it", "Not needed", "no payments for now"]) expect(go(t), t).toMatchObject({ status: "confirmed", topic: "constraint", text: "Not included: Add online payment" });
    expect(go("Only UPI")).toMatchObject({ status: "confirmed", text: "Only UPI" });
    expect(go("Maybe")).toMatchObject({ status: "unclear" });
  });
});

it("limits repeated requests", () => {
  for (let i = 0; i < 3; i++) expect(allowed("t", 3, 1000)).toBe(true);
  expect(allowed("t", 3, 1001)).toBe(false);
  expect(allowed("t", 3, 99_000)).toBe(true);
});
