# BriefReady

Paste a client's request. BriefReady shows what is confirmed, unclear or missing, with the client's own words beside each point. It then prepares questions, a brief and a checklist.

Built by team HOPE (Muntha Venkata Akash) for the BriefReady Project Brief Review problem.

## Run it

Needs Node 22 or newer.

```
npm install
cp .env.example .env.local
npm run dev
```

Add one key to `.env.local`: `ANTHROPIC_API_KEY` or `GEMINI_API_KEY`. If both are set, Claude is used. With no key, or when the model fails, the built-in rule reader does the review and the page says so.

| Command | What it does |
|---|---|
| `npm test` | Unit tests for quotes, status rules, parsing, questions and replies |
| `npm run build && npm run e2e` | Browser tests at 1440, 768 and 390 px with axe checks. Uses installed Chrome and needs no key |
| `npm run eval` | Repeats the accuracy report. Uses your key and downloads 30 public posts |

## Deploy on Vercel

1. Import this repository in Vercel. The default Next.js settings work.
2. Add `ANTHROPIC_API_KEY` or `GEMINI_API_KEY` under Environment Variables.
3. Deploy, then run one review to check the key. The review page names the reader it used.

Set a spending limit with the model provider. The rate limit in this app is kept in memory, so it is separate on each server instance.

## How it works

```
Browser                          Server                         Model
paste or open a file
split messages, choose client
hide phone numbers and emails -> check size and rate   ------> propose points and quotes
                                 check every quote     <------
                                 apply status rules
                                 add what is missing
show marks, questions, brief  <-
save in this browser only
```

The model only proposes. Ordinary code decides:

- **Confirmed** needs the quoted words to exist in the request, come from the client and be specific. ([lib/finalize.ts](lib/finalize.ts), [lib/quote.ts](lib/quote.ts))
- **Unclear** covers vague style words, dates without a date, undecided answers, and quotes that were shortened or not found. ([lib/wording.ts](lib/wording.ts))
- **Missing** comes from a written checklist for each project type, never from the model. ([lib/checklist.ts](lib/checklist.ts))
- Questions come from templates and the client's words, so they add no assumptions. ([lib/questions.ts](lib/questions.ts))

You can change any label or wording. Points you confirm without a quote are marked as added by you.

## Built early

The Round 1 plan kept these three for Round 3. They are finished and in the product now.

1. **Who said it.** Something you suggested stays unclear until the client accepts it. The accepting words are shown.
2. **Reply update.** Paste the client's answer. It closes the matching questions and adds its own quote. Vague answers stay open.
3. **Accuracy report.** Results on 30 labelled public requests are at `/accuracy`, with every mistake listed.

## Next: the three improvements for Round 3

1. **Client confirmation link.** The client opens a link, without an account, answers each open question and accepts or rejects each point. The answers go into the brief as the client's own.
2. **Scope change tracking.** Later messages are compared with the agreed brief. New, changed and conflicting requests are shown with both quotes, and the brief keeps a history.
3. **Hindi, Telugu and mixed-language chats, with a new test.** Vague words, dates and undecided answers are recognised in these languages, and results are published on requests that were not used to improve the instructions.

## Privacy and safety

- The request, names and brief are saved in the browser's local storage. There is no database.
- Message text goes through the server to the model provider. The app does not save or log it. The provider's own terms apply. Google may use free-tier Gemini content to improve its products, so do not use that tier for private client text.
- Sender names are replaced by roles. Names written inside a message are still sent.
- The key stays on the server. Client text is passed to the model as data and shown as plain text.

## Limits

- "Confirmed" means the client wrote it. It does not mean the review understood it perfectly, so check each point.
- Vague words and dates are recognised in English. Other languages depend on the model.
- The reader without a model finds less, and can list one long sentence under several topics.
- A client's reply only answers open questions. A new request inside a reply, such as "also add a blog", is not added, and a confirmed point is not changed. Add it by hand for now.
- A review usually takes 3 to 12 seconds, depending on the model provider.
- One request is saved at a time, in one browser. There are no accounts and no shared briefs.
- The test set is small, comes from one site on one day, and was labelled with AI help. The instructions were improved using the same set.
- Claude support follows Anthropic's documentation but has not been run with a real key yet. All published results use `gemini-3.5-flash-lite`.
- No user testing has been done yet.

## What was used

Next.js, React, TypeScript, Zod, GSAP (hero animation), fflate (opening WhatsApp zip files), Vitest, Playwright and axe-core. Fonts: Bricolage Grotesque and Source Sans 3, both under the SIL Open Font License. No site template was used. Design decisions are in [DESIGN.md](DESIGN.md).

Models: Claude Haiku 5.5 or Gemini 3.5 Flash-Lite, through their HTTP APIs.

**AI assistance:** the code, tests, design and text were written with Claude Code, an AI coding assistant, under the direction of Muntha Venkata Akash.

**Contribution:** Muntha Venkata Akash is the only team member. Akash chose the problem and direction, approved the plan and design, and is responsible for the result.
