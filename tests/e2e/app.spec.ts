import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { strToU8, zipSync } from "fflate";

const axe = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`);
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const reviewSample = async (page: Page, name: string) => {
  await page.goto("/review");
  await page.getByRole("button", { name }).click();
  await page.getByRole("button", { name: "Review this request" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Draft brief");
};

test("full workflow: review, questions, reply, brief", async ({ page }) => {
  await reviewSample(page, "WhatsApp chat");
  const unclear = page.locator(".g-unclear");
  await expect(unclear).toContainText("You suggested this, and the client's answer leaves it open.");
  await expect(unclear.getByRole("button", { name: /modern/i }).first()).toBeVisible();
  await expect(page.locator(".source")).toContainText("Maybe later. Courses, fees and a contact form for sure");
  expect(await axe(page)).toEqual([]);

  await page.getByRole("tab", { name: /Questions/ }).click();
  await page.getByRole("button", { name: /^Copy (first|questions)/ }).click();
  await expect(page.getByRole("status")).toHaveText("Questions copied.");
  const sent = await page.evaluate(() => navigator.clipboard.readText());
  const n = sent.split("\n").find((l) => l.includes("exact date"))!.split(".")[0];
  expect(await axe(page)).toEqual([]);
  await page.getByLabel(/Reply, in any form/).fill(`${n}. 15 January 2027`);
  await page.getByRole("button", { name: "Update the brief" }).click();
  await expect(page.locator(".g-confirmed")).toContainText("From the reply");
  await expect(page.locator(".source")).toContainText("Reply 1");

  await page.getByRole("tab", { name: "Brief" }).click();
  const brief = page.getByLabel(/Edit anything here/);
  await expect(brief).toHaveValue(/15 January 2027/);
  await expect(brief).toHaveValue(/To be confirmed: suggested, not agreed/);
  expect(await axe(page)).toEqual([]);
  expect(await fits(page)).toBe(true);
  await brief.fill("My own words");
  await page.waitForTimeout(400);
  await page.reload();
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(brief).toHaveValue("My own words");
});

test("a person can change labels, fill gaps, add points and clear", async ({ page }) => {
  await reviewSample(page, "One line");
  await expect(page.locator(".g-missing li")).not.toHaveCount(0);
  const row = page.locator("#point-m-budget");
  await row.getByRole("textbox").fill("Agreed on a call");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".g-confirmed")).toContainText("Added by you. The client has not written this.");
  await page.locator(".g-unclear select").first().selectOption("confirmed");
  await expect(page.locator(".g-confirmed")).toContainText("Changed by you.");
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.getByRole("button", { name: "Clear everything" }).click();
  await expect(page.getByLabel("Chat, email or job post")).toHaveValue("");
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test("names and phone numbers stay in the browser; pasted code is only text", async ({ page }) => {
  await page.goto("/review");
  await page.getByLabel("Chat, email or job post").fill("Ravi: Need a website <img src=x onerror=\"window.bad=1\">\nMe: ok\nRavi: Call +91 98765 43210");
  await expect(page.getByRole("group", { name: "Who is who?" })).toBeVisible();
  expect(await axe(page)).toEqual([]);
  const sent = page.waitForRequest("**/api/review");
  await page.getByRole("button", { name: "Review this request" }).click();
  const body = (await sent).postData()!;
  expect(body).not.toContain("Ravi");
  expect(body).not.toContain("98765");
  await expect(page.locator(".source")).toContainText("<img src=x");
  expect(await page.evaluate(() => (window as unknown as { bad?: number }).bad)).toBeUndefined();
});

test("keeps the text when the service fails", async ({ page }) => {
  await page.route("**/api/review", (r) => r.fulfill({ status: 500, body: "" }));
  await page.goto("/review");
  await page.getByRole("button", { name: "One line" }).click();
  await page.getByRole("button", { name: "Review this request" }).click();
  await expect(page.locator(".error")).toContainText("Your text is still here");
  await expect(page.getByLabel("Chat, email or job post")).toHaveValue("Build a modern website quickly");
});

test("opens a WhatsApp export", async ({ page }) => {
  await page.goto("/review");
  const zip = zipSync({ "WhatsApp Chat with Ravi.txt": strToU8("25/12/26, 6:02 pm - Ravi: Need a website\n25/12/26, 6:04 pm - Asha: Sure") });
  await page.locator("input[type=file]").setInputFiles({ name: "chat.zip", mimeType: "application/zip", buffer: Buffer.from(zip) });
  await expect(page.getByRole("group", { name: "Who is who?" })).toContainText("Asha");
});

test("reaching the review page by its button works and keeps a saved review", async ({ page }) => {
  await page.goto("/");
  const cta = page.locator(".top").getByRole("link", { name: "Review a request" });
  await expect(cta).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight / 2));
  await expect(cta).toBeInViewport({ ratio: 1 });
  await cta.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Paste the client/);
  // A runnable script rendered by React in the browser never runs and raises an error in development.
  expect(await page.locator("main script").evaluateAll((els) => els.map((e) => (e as HTMLScriptElement).type))).toEqual(["text/plain"]);

  await page.getByRole("button", { name: "One line" }).click();
  await page.getByRole("button", { name: "Review this request" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Draft brief");
  await page.waitForTimeout(400);
  await page.getByRole("link", { name: "BriefReady", exact: true }).click();
  await page.locator(".hero").getByRole("link", { name: "Review a request" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Draft brief");
});

test("review works with the keyboard alone", async ({ page }) => {
  await page.goto("/review");
  await page.keyboard.press("Tab");
  await expect(page.getByText("Skip to content")).toBeFocused();
  await page.getByLabel("Chat, email or job post").focus();
  await page.keyboard.type("Need a website with a contact form");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await page.getByRole("tab", { name: "Points" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /Questions/ })).toBeFocused();
});

for (const path of ["/", "/review", "/accuracy"]) test(`${path} is accessible, fits and has no console errors`, async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  expect(await axe(page)).toEqual([]);
  expect(await fits(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("hero shows its finished state with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const s of await page.locator("[data-slot], [data-late]").all()) await expect(s).toHaveCSS("opacity", "1");
});

test("hero reaches its finished state on scroll", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(500);
  if (page.viewportSize()!.width >= 960) await expect(page.locator("[data-slot]").first()).toHaveCSS("opacity", "0");
  const end = await page.evaluate(() => { const h = document.querySelector(".hero")!; return matchMedia("(min-width: 960px)").matches ? h.getBoundingClientRect().bottom - innerHeight : h.getBoundingClientRect().height; });
  for (let i = 1; i <= 8; i++) { await page.evaluate((y) => scrollTo(0, y), (end * i) / 8 + 2); await page.waitForTimeout(80); }
  await expect(page.locator("[data-late]").last()).toHaveCSS("opacity", "1");
  const off = await page.locator("[data-slot]").evaluateAll((els) => els.filter((e) => !["none", "matrix(1, 0, 0, 1, 0, 0)"].includes(getComputedStyle(e).transform)).length);
  expect(off).toBe(0);
});
