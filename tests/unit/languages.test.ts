import { describe, expect, it } from "vitest";
import { finalize } from "@/lib/finalize";
import { readByRules } from "@/lib/rules";
import type { Message } from "@/lib/types";
import { agrees, declines, findVague, hasAmount, hasExactTime, isBareAnswer, isHedged } from "@/lib/wording";

const kinds = (t: string) => findVague(t).map((v) => `${v.kind}:${v.text}`);
const review = (text: string) => { const m: Message[] = [{ id: "m1", role: "client", text, round: 0 }]; const r = readByRules(m); return finalize(r.points, m, r.projectType).points; };
const status = (text: string, topic: string) => review(text).filter((p) => p.topic === topic).map((p) => p.status);

describe("Hindi and Telugu wording", () => {
  it("flags vague words in both scripts", () => {
    expect(kinds("ek accha sa design, jaldi chahiye")).toEqual(["style:accha sa", "date:jaldi"]);
    expect(kinds("सुंदर वेबसाइट चाहिए, जल्दी से जल्दी")).toEqual(["style:सुंदर", "date:जल्दी से जल्दी"]);
    expect(kinds("website manchiga undali, twaraga kavali")).toEqual(["style:manchiga", "date:twaraga"]);
    expect(kinds("సింపుల్‌గా ఉండాలి, త్వరగా కావాలి")).toEqual(["style:సింపుల్‌గా", "date:త్వరగా"]);
    expect(kinds("kam budget mein, gallery wagairah")).toEqual(["check:kam budget mein", "check:wagairah"]);
  });
  it("does not flag ordinary words that look similar", () => {
    expect(kinds("accha, theek hai. 25000 kante takkuva")).toEqual([]);
    expect(isHedged("launch ke baad mein 1 mahina support")).toBe(false);
    expect(isHedged("Do the dashboard")).toBe(false);
  });
  it("knows undecided answers", () => {
    for (const t of ["shayad baad mein", "abhi decide nahi kiya", "sochke bataunga", "pata nahi", "tarvata chuddam", "bahusha", "inka decide cheyaledu", "शायद", "बाद में देखेंगे", "తర్వాత చూద్దాం", "ఇంకా నిర్ణయించలేదు"]) expect(isHedged(t), t).toBe(true);
  });
  it("tells a real date from a festival", () => {
    for (const t of ["15 tareekh tak", "do hafte mein", "10 din ke andar", "rendu vaaralu lo", "15 January lopu", "१५ जनवरी तक", "15 జనవరి లోపు", "3 నెలల్లో", "10వ తేదీ కల్లా", "November 15th lopu", "दो हफ्ते में"]) expect(hasExactTime(t), t).toBe(true);
    for (const t of ["Diwali se pehle", "Sankranti mundu", "दिवाली से पहले", "పండుగ ముందు", "ek din"]) expect(hasExactTime(t), t).toBe(false);
  });
  it("reads money in words and digits", () => {
    for (const t of ["25 hazaar", "pachees hazaar", "20 velu", "२५ हज़ार", "25 వేలు", "రూ. 5000"]) expect(hasAmount(t), t).toBe(true);
    expect(hasAmount("budget pata nahi")).toBe(false);
  });
  it("knows yes and no", () => {
    for (const t of ["haan kar do", "ji haan", "avunu", "sare", "हाँ", "సరే"]) { expect(agrees(t), t).toBe(true); expect(declines(t), t).toBe(false); }
    for (const t of ["nahi chahiye", "payment vaddu", "नहीं", "వద్దు", "blog ki zaroorat nahi"]) { expect(declines(t), t).toBe(true); expect(agrees(t), t).toBe(false); }
    expect(isBareAnswer("haan ji")).toBe(true);
    expect(isBareAnswer("haan, 5 pages")).toBe(false);
  });
  it("applies the same rules to a whole request without a model", () => {
    const t = "Coaching centre ke liye website chahiye. 5 pages. Diwali se pehle chahiye. Photos main bhej dunga. Budget 25 hazaar hai.";
    expect(status(t, "goal")).toEqual(["confirmed"]);
    expect(status(t, "pages")).toEqual(["confirmed"]);
    expect(status(t, "deadline")).toEqual(["unclear"]);
    expect(status(t, "content")).toEqual(["confirmed"]);
    expect(status(t, "budget")).toEqual(["confirmed"]);
    const te = "మా షాప్ కోసం వెబ్‌సైట్ కావాలి. 4 పేజీలు. 15 జనవరి లోపు కావాలి. ఆన్‌లైన్ పేమెంట్ తర్వాత చూద్దాం.";
    expect(status(te, "goal")).toEqual(["confirmed"]);
    expect(status(te, "deadline")).toEqual(["confirmed"]);
    expect(status(te, "features")).toEqual(["unclear"]);
  });
});
