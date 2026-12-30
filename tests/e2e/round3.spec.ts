import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const axe = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`);
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const review = async (page: Page, sample = "WhatsApp chat") => {
  await page.goto("/review");
  await page.getByRole("button", { name: sample }).click();
  await page.getByRole("button", { name: "Review this request" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Draft brief");
};

test("client link: accept, correct and answer on another device", async ({ page, browser }, info) => {
  await review(page);
  await page.getByRole("tab", { name: /Questions/ }).click();
  await page.getByLabel(/Your name/).fill("Akash");
  await page.getByRole("button", { name: "Create the link" }).click();
  const link = await page.getByLabel("Link for your client").inputValue();
  expect(link).toContain("/confirm#r=");
  expect(await axe(page)).toEqual([]);

  // A different browser profile, with nothing saved in it.
  const phone = await (await browser.newContext({ viewport: info.project.use.viewport })).newPage();
  const calls: string[] = [];
  phone.on("request", (r) => r.method() === "POST" && calls.push(r.url()));
  await phone.goto(link);
  await expect(phone.getByRole("heading", { level: 1 })).toHaveText("Check your project brief");
  await expect(phone.getByText("Akash wants to be sure")).toBeVisible();
  await expect(phone.getByText("We wrote: \u201cDo you want a Hindi version as well?\u201d")).toBeVisible();
  await expect(phone.getByText("You answered: \u201cYes please\u201d")).toBeVisible();
  await phone.getByRole("button", { name: "Prepare my reply" }).click();
  await expect(phone.locator(".error")).toHaveText("Answer at least one point or question first.");
  const budget = phone.getByRole("group", { name: /Budget/ });
  await budget.getByLabel("Not right").check();
  await budget.getByLabel("What should it be?").fill("Budget is 30,000 rupees");
  await phone.getByRole("button", { name: "Mark the rest as right" }).click();
  await expect(budget.getByLabel("Not right")).toBeChecked();
  await phone.getByRole("group", { name: /online payment/i }).getByLabel("No", { exact: true }).check();
  await phone.getByRole("group", { name: /exact date/ }).getByLabel("Your answer").fill("15 January 2027");
  await phone.getByLabel("Your name").fill("Ravi");
  expect(await axe(phone)).toEqual([]);
  expect(await fits(phone)).toBe(true);
  await phone.reload();
  await expect(phone.getByRole("group", { name: /exact date/ }).getByLabel("Your answer")).toHaveValue("15 January 2027");
  await phone.getByRole("button", { name: "Prepare my reply" }).click();
  await expect(phone.getByRole("heading", { name: /send your reply/ })).toBeFocused();
  expect(await axe(phone)).toEqual([]);
  const back = await phone.getByLabel("Your reply link").inputValue();
  expect(calls).toEqual([]);

  // Opening it where no brief is saved explains what to do and changes nothing.
  await phone.goto(back);
  await expect(phone.locator(".error")).toContainText("not saved in this browser");

  await page.goto(back);
  await expect(page.getByRole("status")).toContainText("Ravi accepted");
  await expect(page.getByRole("tab", { name: "Changes (1)" })).toHaveAttribute("aria-selected", "true");
  const change = page.locator(".ch");
  await expect(change).toContainText("25,000 rupees");
  await expect(change).toContainText("Budget is 30,000 rupees");
  expect(await axe(page)).toEqual([]);
  await change.getByRole("button", { name: "Use the new one" }).click();
  await page.getByRole("tab", { name: "Points" }).click();
  await expect(page.locator(".g-confirmed")).toContainText("Accepted by the client on");
  await page.getByRole("tab", { name: "Brief" }).click();
  const brief = page.getByLabel(/Edit anything here/);
  await expect(brief).toHaveValue(/15 January 2027/);
  await expect(brief).toHaveValue(/30,000 rupees/);
  await expect(brief).toHaveValue(/Not included: .*online payment/i);
  await expect(brief).toHaveValue(/Accepted by the client: \d+ points/);

  // The same reply pasted again, as a whole message, is recognised and not applied twice.
  const before = await brief.inputValue();
  await page.getByRole("tab", { name: "Changes" }).click();
  await page.getByLabel(/Reply, in any form/).fill(`My answers:\n${back}`);
  await page.getByRole("button", { name: "Update the brief" }).click();
  await expect(page.getByRole("status")).toHaveText("This reply is already in your brief.");
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(brief).toHaveValue(before);
});

test("scope changes: decide, undo, note, history", async ({ page }) => {
  await review(page, "Email");
  await page.getByRole("tab", { name: "Changes" }).click();
  await page.getByLabel(/Reply, in any form/).fill("Also add a blog. Please finish by 10 January 2027 instead.");
  await page.getByRole("button", { name: "Update the brief" }).click();
  await expect(page.getByRole("tab", { name: "Changes (2)" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("2 changes to decide");
  const blog = page.locator(".ch", { hasText: "New request" }), date = page.locator(".ch", { hasText: "10 January" });
  await expect(date).toContainText("30 January 2027");
  expect(await axe(page)).toEqual([]);
  expect(await fits(page)).toBe(true);

  await page.getByRole("tab", { name: "Points" }).click();
  await page.getByRole("button", { name: /A later message says something else/ }).click();
  await blog.getByRole("button", { name: "Leave it out" }).click();
  await date.getByRole("button", { name: "Use the new one" }).click();
  await page.getByRole("tab", { name: "Brief" }).click();
  const brief = page.getByLabel(/Edit anything here/);
  await expect(brief).toHaveValue(/## Deadline\n- Please finish by 10 January 2027 instead/);
  await expect(brief).toHaveValue(/Not agreed, .*blog/);

  await page.getByRole("tab", { name: "Changes" }).click();
  await page.getByRole("button", { name: "Copy change note" }).click();
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, "")).toContain("Not agreed, the brief stays as it was\n- Features: Also add a blog\n");
  await page.getByRole("button", { name: /^Undo.*10 January/ }).click();
  await expect(page.getByRole("tab", { name: "Changes (1)" })).toBeVisible();
  await expect(page.locator(".hist")).toContainText("You took back a decision");
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.getByRole("tab", { name: "Changes (1)" })).toBeVisible();
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(brief).toHaveValue(/## Deadline\n- Please finish by 30 January 2027/);
});

test("Hinglish example keeps undecided and festival dates open", async ({ page }) => {
  await review(page, "Hinglish");
  await expect(page.locator(".g-unclear")).toContainText("Diwali se pehle");
  await expect(page.locator(".g-unclear")).toContainText("baad mein");
  await expect(page.locator(".g-confirmed")).toContainText("Photos main bhej dunga");
});

test("a cut-off client link explains itself", async ({ page }) => {
  await page.goto("/confirm#r=abc");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This link is not complete");
  expect(await axe(page)).toEqual([]);
  expect(await fits(page)).toBe(true);
});
