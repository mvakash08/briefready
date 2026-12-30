import { describe, expect, it } from "vitest";
import { buildBrief } from "@/lib/brief";
import { buildQuestions } from "@/lib/questions";
import { answerLinkSchema, applyClientReply, inviteSchema, makeInvite, pack, replyCode, unpack, type ClientReply } from "@/lib/share";
import type { Message, Point } from "@/lib/types";

const AT = "2027-01-02T10:00:00.000Z", ID = "abcdefgh12345678";
const q = (text: string) => ({ messageId: "m1", start: 0, end: text.length, text });
const POINTS: Point[] = [
  { id: "p1", topic: "goal", text: "Website for a clinic", status: "confirmed", quote: q("website for clinic") },
  { id: "p2", topic: "pages", text: "5 pages", status: "confirmed", quote: q("5 pages") },
  { id: "p3", topic: "features", text: "Photo gallery", status: "confirmed" },
  { id: "p4", topic: "features", text: "Online payment", status: "unclear", kind: "suggestion", quote: q("add online payment?") },
  { id: "m-deadline", topic: "deadline", text: "A date to finish by", status: "missing" },
];
const questions = buildQuestions(POINTS);
const { invite, share } = makeInvite(POINTS, questions, "Clinic", "Akash", ID, AT);
const reply = (r: Partial<ClientReply>): ClientReply => ({ v: 1, id: ID, rid: "reply00000000001", name: "Meera", at: AT, points: {}, answers: {}, ...r });
const apply = (r: Partial<ClientReply>, points = POINTS) => applyClientReply(points, share, reply(r), "other", 1);

describe("client link", () => {
  it("survives the trip in any script and rejects a damaged link", () => {
    const big = { ...invite, title: "క్లినిక్ वेबसाइट 🙂" };
    expect(unpack(pack(big), inviteSchema)).toEqual(big);
    expect(pack(big)).toMatch(/^[\w-]+$/);
    expect(unpack(pack(big).slice(0, -12), inviteSchema)).toBeUndefined();
    expect(unpack("hello", inviteSchema)).toBeUndefined();
    expect(unpack(pack({ v: 1, id: ID }), answerLinkSchema)).toBeUndefined();
    expect(replyCode(`My answers:\nhttps://x.app/review#a=${pack(reply({}))}`)).toBe(pack(reply({})));
  });
  it("shares confirmed points as points and everything else as questions", () => {
    expect(invite.points.map((p) => p.id)).toEqual(["p1", "p2", "p3"]);
    expect(invite.questions.find((x) => x.text.includes("Online payment"))).toMatchObject({ yesNo: true });
  });
  it("puts answers in as the client's own words, with the same rules", () => {
    const out = apply({ answers: { "q-m-deadline": "15 January 2027", "q-p4": "Yes, but only UPI" } });
    expect(out.points.find((p) => p.topic === "deadline")).toMatchObject({ status: "confirmed", quote: { text: "15 January 2027" } });
    expect(out.points.find((p) => p.text.startsWith("Online payment"))).toMatchObject({ status: "confirmed", text: "Online payment: but only UPI" });
    expect(apply({ answers: { "q-m-deadline": "before Diwali" } }).points.find((p) => p.topic === "deadline")).toMatchObject({ status: "unclear" });
    expect(apply({ answers: { "q-p4": "No" } }).points).toContainEqual(expect.objectContaining({ topic: "constraint", text: "Not included: Online payment" }));
  });
  it("marks accepted points and says so in the brief", () => {
    const out = apply({ points: { p1: true, p2: true } });
    expect(out).toMatchObject({ accepted: 2, rejected: 0 });
    expect(out.points.filter((p) => p.accepted).map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(buildBrief(out.points, "other", "")).toContain("Accepted by the client: 2 points, 2 January 2027");
  });
  it("opens a rejected point and offers the correction as a change", () => {
    const out = apply({ points: { p2: "We need 8 pages", p3: "" } });
    expect(out.points.find((p) => p.id === "p2")).toMatchObject({ status: "unclear", kind: "rejected" });
    expect(out.changes).toHaveLength(1);
    expect(out.changes[0]).toMatchObject({ kind: "changed", pointId: "p2", before: { text: "5 pages" }, after: { text: "We need 8 pages", status: "confirmed" } });
    expect(buildQuestions(out.points).map((x) => x.text)).toContain("You said this is not right: \u201cPhoto gallery\u201d. What should it be?");
    expect(apply({ points: { p3: "not needed" } }).changes[0].kind).toBe("removed");
  });
  it("ignores a verdict about wording that has changed since", () => {
    const edited = POINTS.map((p) => (p.id === "p2" ? { ...p, text: "6 pages" } : p));
    expect(apply({ points: { p2: true } }, edited)).toMatchObject({ accepted: 0, outdated: 1 });
  });
  it("never shows the builder's words as the client's", () => {
    const hindi: Point = { ...POINTS[0], id: "p8", text: "Hindi version", quote: { ...q("Do you want Hindi?"), messageId: "m2" } };
    const messages = [{ id: "m1", role: "client", text: "", round: 0 }, { id: "m2", role: "builder", text: "", round: 0 }] as Message[];
    const sent = (p: Point) => makeInvite([p], [], "", "", ID, AT, messages).invite.points[0];
    expect(sent({ ...hindi, agreement: { ...q("Yes please"), messageId: "m3" } })).toMatchObject({ quote: "Do you want Hindi?", asked: true, agreed: "Yes please" });
    expect(sent(hindi)).toMatchObject({ asked: true });
    expect(sent(POINTS[0]).asked).toBeUndefined();
  });
  it("asks once about points with the same wording", () => {
    const pts: Point[] = [POINTS[0], { ...POINTS[0], id: "p9", topic: "pages" }];
    const s = makeInvite(pts, [], "", "", ID, AT);
    expect(s.invite.points.map((p) => p.id)).toEqual(["p1"]);
    expect(applyClientReply(pts, s.share, reply({ points: { p1: true } }), "other", 1)).toMatchObject({ accepted: 2 });
    const no = applyClientReply(pts, s.share, reply({ points: { p1: "A shop" } }), "other", 1);
    expect(no.changes).toHaveLength(1);
    expect(no.points.filter((p) => p.kind === "rejected")).toHaveLength(2);
  });
  it("keeps two identical answers apart", () => {
    const pts: Point[] = [{ id: "m-budget", topic: "budget", text: "Budget", status: "missing" }, { id: "m-content", topic: "content", text: "Content", status: "missing" }];
    const s = makeInvite(pts, buildQuestions(pts), "", "", ID, AT).share;
    const out = applyClientReply(pts, s, reply({ answers: { "q-m-budget": "You suggest", "q-m-content": "You suggest" } }), "other", 1);
    expect(out.points.filter((p) => p.quote).map((p) => p.quote!.messageId).sort()).toEqual(["r1-1", "r1-2"]);
  });
});
