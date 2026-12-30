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
| `npm test` | Unit tests for quotes, status rules, parsing, languages, changes and client links |
| `npm run build && npm run e2e` | Browser tests at 1440, 768 and 390 px with axe checks. Uses installed Chrome and needs no key |
| `npm run eval` | Repeats the English accuracy report. Uses your key and downloads 30 public posts |
| `npm run eval:languages` | Checks the 36 Hindi and Telugu requests. The published first run is kept |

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

## The three improvements for Round 3

1. **Client confirmation link.** Under Questions, create one link. The client opens it on any device without an account, accepts or corrects each point, and answers the questions. They send back a reply link, which fills in the brief with their own words. Accepted points are marked with the date, and corrections wait for your decision. ([lib/share.ts](lib/share.ts), [components/ConfirmForm.tsx](components/ConfirmForm.tsx))
2. **Scope change tracking.** Every later message is compared with the brief. New, changed, conflicting and removed items are shown beside the old wording, with quotes. Nothing changes until you accept it, and every decision can be undone. The brief lists the changes, and a change note is ready to send. ([lib/changes.ts](lib/changes.ts))
3. **Hindi, Telugu and mixed-language chats.** Vague words, dates, money, yes, no and undecided answers are recognised in both languages, in their own scripts and typed in English letters. On 36 unseen requests the review was correct in 158 of 163 checks. The limits of that test are on `/accuracy`. ([lib/languages.ts](lib/languages.ts), [eval/languages.ts](eval/languages.ts))

Built in Round 2: tracking who said it, updating the brief from a reply, and the accuracy report.

### Why the link needs no database

The brief is compressed into the part of the address after `#`. Browsers never send that part to a server. The cost is one extra step: the client sends a reply link back, instead of the answers arriving on their own.

### How the language test was kept fair

The language rules were committed first (`2028b2a`). A script then planned 36 requests at random, a larger model wrote them, and the set was committed before its first run. Only that first run is published. Four of its five mistakes were fixed later. A repeat run gave 162 of 163, but that is not a fair score, because the set was no longer unseen.

## Privacy and safety

- The request, names and brief are saved in the browser's local storage. There is no database.
- Message text goes through the server to the model provider. The app does not save or log it. The provider's own terms apply. Google may use free-tier Gemini content to improve its products, so do not use that tier for private client text.
- Sender names are replaced by roles. Names written inside a message are still sent.
- The key stays on the server. Client text is passed to the model as data and shown as plain text.

## Limits

- "Confirmed" means the client wrote it. It does not mean the review understood it perfectly, so check each point.
- Vague words and dates are recognised in English, Hindi and Telugu. Other languages depend on the model. Questions are written in English.
- The reader without a model finds less, and can list one long sentence under several topics.
- The client's answers do not arrive on their own. The client has to send the reply link back, and it must be opened or pasted in the browser that made the brief.
- A reply link is not signed. Anyone who has the client link could answer it, so check who sent it.
- Without a model, change detection covers dates, money, page counts, additions and removals only.
- A review usually takes 3 to 12 seconds, depending on the model provider.
- One request is saved at a time, in one browser. There are no accounts and no shared briefs.
- The English test set is small, comes from one site on one day, and was labelled with AI help. The instructions were improved using the same set.
- Claude support follows Anthropic's documentation but has not been run with a real key yet. All published results use `gemini-3.5-flash-lite`.
- No user testing has been done yet.

## Roadmap

- Trials with freelancers and their clients. None have been done yet.
- A native speaker's check of the Hindi and Telugu word lists and test set.
- The client page and questions in Hindi and Telugu.
- Optional automatic delivery of the client's answers, encrypted so the server cannot read them.
- Several briefs saved at once.

## What was used

Next.js, React, TypeScript, Zod, GSAP (hero animation), fflate (opening WhatsApp zip files), Vitest, Playwright and axe-core. Fonts: Bricolage Grotesque and Source Sans 3, both under the SIL Open Font License. No site template was used. Design decisions are in [DESIGN.md](DESIGN.md).

Models: Claude Haiku 5.5 or Gemini 3.5 Flash-Lite, through their HTTP APIs.

**Live site:** https://briefready-kappa-gold.vercel.app

**AI assistance:** the code, tests, design and text were written with Claude Code, an AI coding assistant, under the direction of Muntha Venkata Akash.

**Contribution:** Muntha Venkata Akash is the only team member. Akash chose the problem and direction, approved the plan and design, and is responsible for the result.
