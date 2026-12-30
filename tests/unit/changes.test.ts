import { describe as group, expect, it } from "vitest";
import { changeNote, changesByRules, decide, findChanges, undo, type RawChange } from "@/lib/changes";
import type { Message, Point, Role } from "@/lib/types";

const AT = "2027-01-02T10:00:00.000Z";
const msg = (text: string, role: Role = "client", id = "r1"): Message => ({ id, role, text, round: 1 });
const pt = (id: string, topic: Point["topic"], text: string, more: Partial<Point> = {}): Point => ({ id, topic, text, status: "confirmed", ...more });
const BRIEF = [pt("p1", "pages", "5 pages"), pt("p2", "deadline", "Finish by 15 January 2027"), pt("p3", "features", "Photo gallery"), pt("p4", "budget", "25,000 rupees")];
const raw = (r: Partial<RawChange>): RawChange => ({ kind: "changed", pointId: "", topic: "features", text: "x", quote: "", messageId: "r1", agreementQuote: "", ...r });
const find = (r: RawChange[], text: string, points = BRIEF) => findChanges(r, points, [msg(text)], [], 1, AT);

group("scope changes", () => {
  it("ignores a change whose words are not in the message", () => {
    expect(find([raw({ pointId: "p1", topic: "pages", text: "8 pages", quote: "make it 8 pages" })], "Thanks!").changes).toEqual([]);
  });
  it("tells a clear change from a contradiction", () => {
    expect(find([raw({ pointId: "p1", topic: "pages", text: "8 pages", quote: "make it 8 pages" })], "Please make it 8 pages").changes[0]).toMatchObject({ kind: "changed", before: { id: "p1" }, after: { text: "8 pages" } });
    expect(find([raw({ pointId: "p1", topic: "pages", text: "8 pages", quote: "the 8 pages" })], "I will send text for the 8 pages").changes[0].kind).toBe("conflict");
  });
  it("does not call an added detail a conflict", () => {
    expect(find([raw({ kind: "conflict", pointId: "p3", text: "Gallery with captions", quote: "The gallery should have captions" })], "The gallery should have captions").changes[0].kind).toBe("changed");
  });
  it("treats a second deadline or budget as a conflict even when the reader calls it new", () => {
    expect(find([raw({ kind: "new", topic: "deadline", text: "Launch on 10 January", quote: "launch on 10 January" })], "We launch on 10 January").changes[0]).toMatchObject({ kind: "conflict", pointId: "p2" });
  });
  it("does not report a repeated point, or words that already answered a question", () => {
    expect(find([raw({ kind: "new", topic: "features", text: "Photo gallery", quote: "photo gallery" })], "yes, the photo gallery").changes).toEqual([]);
    const used = [{ messageId: "r1", start: 0, end: 20, text: "" }];
    expect(findChanges([raw({ kind: "new", quote: "Add a blog", text: "A blog" })], BRIEF, [msg("Add a blog")], used, 1, AT).changes).toEqual([]);
  });
  it("puts a volunteered answer into a gap instead of calling it a change", () => {
    const gap = [...BRIEF, pt("m-content", "content", "Who supplies text", { status: "missing" })];
    const out = find([raw({ kind: "new", topic: "content", text: "Client sends photos", quote: "I will send photos" })], "I will send photos", gap);
    expect(out.changes).toEqual([]);
    expect(out.fills[0]).toMatchObject({ topic: "content", status: "confirmed" });
  });
  it("keeps a freelancer's own idea open until the client agrees", () => {
    const chat = [msg("Shall I add a blog?", "builder", "r1"), msg("Not sure", "client", "r2")];
    const out = findChanges([raw({ kind: "new", text: "A blog", quote: "Shall I add a blog?", agreementQuote: "Not sure" })], BRIEF, chat, [], 1, AT);
    expect(out.changes[0].after).toMatchObject({ status: "unclear", kind: "suggestion" });
  });
  it("changes the brief only when accepted, and undoes it", () => {
    const { changes: [c] } = find([raw({ pointId: "p1", topic: "pages", text: "8 pages", quote: "make it 8 pages" })], "make it 8 pages");
    expect(decide(BRIEF, c, false)).toBe(BRIEF);
    const after = decide(BRIEF, c, true);
    expect(after.map((p) => p.text)).toEqual(["8 pages", "Finish by 15 January 2027", "Photo gallery", "25,000 rupees"]);
    expect(undo(after, { ...c, state: "accepted" })).toEqual(BRIEF);
  });
  it("records something taken out as not included", () => {
    const { changes: [c] } = find([raw({ kind: "removed", pointId: "p3", quote: "remove the gallery" })], "Please remove the gallery");
    expect(decide(BRIEF, c, true)).toContainEqual(expect.objectContaining({ topic: "constraint", text: "Not included: Photo gallery", status: "confirmed" }));
    const { changes: [d] } = find([raw({ kind: "removed", pointId: "p3", quote: "maybe remove the gallery" })], "maybe remove the gallery");
    expect(decide(BRIEF, d, true).find((p) => p.topic === "constraint")).toMatchObject({ status: "unclear" });
  });
  it("finds the common changes without a model", () => {
    const kinds = (t: string) => changesByRules(BRIEF, [msg(t)]).map((c) => `${c.kind}:${c.topic}:${c.pointId}`);
    expect(kinds("Also add a blog. Make it 8 pages.")).toEqual(["new:features:", "changed:pages:p1"]);
    expect(kinds("Please finish by 10 January 2027")).toEqual(["changed:deadline:p2"]);
    expect(kinds("We don't need the gallery")).toEqual(["removed:features:p3"]);
    expect(kinds("Ek blog bhi chahiye. Gallery nahi chahiye")).toEqual(["new:features:", "removed:features:p3"]);
    expect(kinds("Thanks, looks good")).toEqual([]);
  });
  it("writes a note with every decision", () => {
    const { changes } = find([raw({ pointId: "p1", topic: "pages", text: "8 pages", quote: "make it 8 pages" }), raw({ kind: "new", text: "A blog", quote: "add a blog" })], "make it 8 pages and add a blog");
    const note = changeNote([{ ...changes[0], state: "accepted" }, changes[1]]);
    expect(note).toContain("Agreed\n- Pages: 5 pages \u2192 8 pages");
    expect(note).toContain("Is this an addition to the project: \u201cadd a blog\u201d?");
  });
});
