# Design

Written before any component. If code and this file disagree, fix one of them.

## Idea

A client request being marked up by hand. Three marks carry the whole product, and they look the same everywhere:

| State | Mark | Also carried by |
|---|---|---|
| Confirmed | solid mint highlight | the word "Confirmed", a tick |
| Unclear | gold underline | the word "Unclear", a wave |
| Missing | dashed red outline, empty | the word "Missing", a dashed box |

Colour never carries a state alone.

## Palette (OKLCH, six colours)

| Token | Value | Role |
|---|---|---|
| `--petrol` | `oklch(0.32 0.045 210)` | dark ground, primary action |
| `--ink` | `oklch(0.26 0.03 205)` | text on light |
| `--paper` | `oklch(0.99 0.004 160)` | sheets the user reads or edits |
| `--mint` | `oklch(0.85 0.07 168)` | Confirmed |
| `--gold` | `oklch(0.81 0.145 80)` | Unclear, and the current step |
| `--red` | `oklch(0.5 0.16 30)` | Missing, and errors |

The page ground, lines and quiet text are mixes of ink and paper, not extra hues. No gradients.

## Type

- Display: Bricolage Grotesque (variable), 600 to 700, tight tracking. Headlines and labels of record only.
- Body and interface: Source Sans 3 (variable), 400 to 600.
- Self-hosted through `next/font` with metric-matched fallbacks, so text does not shift.
- Fluid scale: `--t-hero` clamp(2.4rem, 5vw, 4.6rem), `--t-h2` clamp(1.7rem, 3vw, 2.6rem), `--t-h3` 1.3rem, body 1.0625rem, small 0.94rem. Nothing below 0.875rem.

## Layout and shape

- 12-column feel, max width 1240px, side padding clamp(20px, 4vw, 56px).
- Radius says what a thing is: 3px for marks, 8px for controls, 18px for a sheet. Sheets never nest.
- "Review a request" is the main action. It is a gold button in the header, which stays in view while scrolling, and a large button in the hero and at the end of the home page. On its own page the form's button takes over.
- Left-aligned. No centred hero, no pill badge, no icon tiles.

## Signature moment: live markup

- **What:** on the home page a raw chat gets marked up, then its phrases travel into the brief.
- **Trigger:** scroll position. The stage is CSS `sticky`; native scrolling is never taken over.
- **Timing:** scrubbed over 1.8 extra screens. 0 to 40% marks draw one by one. 40 to 82% phrases travel. 82 to 100% missing items and questions appear.
- **Properties:** `transform` and `opacity` only.
- **Mobile (under 960px):** not sticky. Chat, then brief. Marks draw once when they enter view, brief rows settle in place.
- **Reduced motion or no JavaScript:** the finished state, with no movement.
- **Why no WebGL:** the product is about words. Text keeps the page light, selectable and readable by screen readers.

The page a client opens has no navigation and one column, because the client has one job there.

Everything else stays still, apart from short colour changes on hover and focus.

## Budgets

LCP under 1.5 s, CLS under 0.05, INP under 100 ms, first view under 3 MB, no axe violations at 1440, 768 and 390 px.

## Copy

Say what the control does. No benefit slogans, no invented numbers. "To be confirmed" is the only wording for an open field.

Measured locally on 26 December 2026, on a production build: desktop LCP 0.2 to 0.8 s, CLS 0, interactions 56 to 88 ms, 307 KB for the first view. With simulated slow 4G and a 4 times slower processor: LCP 1.1 to 1.6 s, CLS up to 0.026, typing up to 64 ms. Choosing an example took 80 to 200 ms there, which misses the 100 ms budget. These are lab numbers from one computer.
