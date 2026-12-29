---
name: agedrop
description: One text in two inks. Red is whoever may read, cyan is whoever may not.
colors:
  reader-red: "#ff4338"
  public-cyan: "#27c3e0"
  on-ink: "#15171c"
  paper: "#fcfcfd"
  paper-dark: "#0f1117"
  wash: "#eef2f6"
  wash-dark: "#1b1e27"
  ink: "#15171c"
  ink-dark: "#f1f3f6"
  body: "#30343d"
  body-dark: "#d0d5de"
  soft: "#565c68"
  soft-dark: "#a4acba"
  line: "#d9dde4"
  line-dark: "#333845"
  red-text: "#c01408"
  red-text-dark: "#ff8d85"
  cyan-text: "#00687d"
  cyan-text-dark: "#62d5ea"
  cipher-red: "#ff6a60"
  cipher-red-dark: "#e23a30"
  cipher-cyan-dark: "#1795ae"
  cipher-agent: "#0a4f5e"
typography:
  cipher:
    fontFamily: "Martian Mono, ui-monospace, monospace"
    fontWeight: 800
  display:
    fontFamily: "Host Grotesk, Host Grotesk Variable, system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 1.9rem + 2.6vw, 3.5rem)"
    fontWeight: 790
    lineHeight: 1.02
    letterSpacing: "-0.02em"
  display-large:
    fontFamily: "Host Grotesk, Host Grotesk Variable, system-ui, sans-serif"
    fontSize: "clamp(2.6rem, 6.2vw, 5.6rem)"
    fontWeight: 790
    lineHeight: 0.99
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Host Grotesk, Host Grotesk Variable, system-ui, sans-serif"
    fontSize: "clamp(2rem, 4.4vw, 3.5rem)"
    fontWeight: 780
    lineHeight: 1.04
    letterSpacing: "-0.018em"
  headline-docs:
    fontFamily: "Host Grotesk, Host Grotesk Variable, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 760
    lineHeight: 1.15
    letterSpacing: "-0.016em"
  title:
    fontFamily: "Host Grotesk, Host Grotesk Variable, system-ui, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 720
    lineHeight: 1.2
    letterSpacing: "-0.018em"
  title-small:
    fontFamily: "Host Grotesk, Host Grotesk Variable, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 720
  lead:
    fontFamily: "Host Grotesk, Host Grotesk Variable, system-ui, sans-serif"
    fontSize: "1.175rem"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "Host Grotesk, Host Grotesk Variable, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Host Grotesk, Host Grotesk Variable, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 650
  code:
    fontFamily: "Google Sans Code, Google Sans Code Variable, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.7
  code-small:
    fontFamily: "Google Sans Code, Google Sans Code Variable, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.7
rounded:
  chip: "4px"
  block: "8px"
  group: "14px"
  pill: "999px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "0 1.4rem"
    height: "50px"
  button-primary-hover:
    backgroundColor: "{colors.reader-red}"
    textColor: "{colors.on-ink}"
  nav-current:
    backgroundColor: "{colors.reader-red}"
    textColor: "{colors.on-ink}"
    rounded: "{rounded.pill}"
    padding: "5px 14px"
  code-block:
    backgroundColor: "{colors.wash}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    rounded: "{rounded.block}"
---

# Design System: agedrop

Covers the landing page (`site/`) and the documentation (`docs/.vitepress/`). The web app (`web/`) has its own, older
look. The tokens are in `site/styles.css`; `docs/.vitepress/theme/style.css` copies them. Change both together.

## Overview

**Creative North Star: "One text in two inks"**

An encrypted file looks the same to everyone; the key decides who can read it. The design says that with print: two
inks laid over each other are noise until you hold the filter of the right colour. Red is whoever may read. Cyan is
whoever may not, and everything that is public.

The landing page plays it loud, with a full-width cipher and whole sections in one ink. The documentation is the same
world with the volume down: a white page where an ink appears only when it says something.

**Key Characteristics:**
- Two inks and near-black on paper; nothing else has a colour.
- Flat: no shadows, no gradients as decoration, no dark slabs for code.
- Large, heavy, tight headlines over calm text.
- Pills for what can be pressed or is selected, 8px blocks for code.

## Colors

### Primary
- **Reader red** (`reader-red`): a holder of a private key, and "you are here": the filter, the current page, the
  decrypt step, the closing section. Text on it is always `on-ink`, in both modes.

### Secondary
- **Public cyan** (`public-cyan`): the agent, ciphertext, everything anyone may see. Text on it is always `on-ink`.

### Neutral
- **Paper, wash, ink, body, soft, line**: page, code ground, headings, text, captions, rules. Each has a `-dark`
  partner; the CSS pairs them with `light-dark()`.
- **Red text, cyan text**: the inks darkened (lightened in dark mode) until they pass 4.5:1 as text. In code, red is
  a string, cyan an option or a key.
- **Cipher red, cipher cyan**: the big cipher only, lighter in light mode and darker in dark mode so that the overlap
  stays readable; **cipher agent** is the ciphertext under the cyan filter.

### Named Rules
**The Meaning Rule.** An ink appears only when it says who may read, where you are, or what a piece of code is. A link
is ink with an underline, not a colour.

**The Overlap Rule.** Where the inks overlap they mix: `multiply` in light mode, `screen` in dark mode.

## Typography

**Display and Body Font:** Host Grotesk
**Code Font:** Google Sans Code
**Cipher Font:** Martian Mono, 75 % wide

The landing page loads them from Google Fonts. The docs ship them from npm, where the same families are called
"Host Grotesk Variable" and "Google Sans Code Variable".

### Hierarchy
- **Cipher** (800): the big cipher on the landing page, and nowhere else.
- **Display** (790): the page title in the docs. **Display large** is the landing page's headline and closing line.
- **Headline** (780): landing sections. **Headline docs** (760): `h2` in the documentation.
- **Title** (720): steps and columns on the landing page. **Title small**: `h3` in the docs, questions, the wordmark.
- **Lead** (400): the first paragraph after a headline.
- **Body** (400): at most 40rem wide.
- **Label** (650): buttons, the page list, table text.
- **Code** (400, commands 700). **Code small** on a phone; the landing page goes to 0.8125rem there.

### Named Rules
**The Air Rule.** Headlines are tight, never tighter than -0.02em: below that the letters of Host Grotesk touch.

## Layout

The side gutter is `clamp(1rem, 4vw, 3.5rem)`, sections are `clamp(4rem, 8vw, 7rem)` apart. The landing page is one
column, two from 860px and three only from 1080px. The docs are the VitePress layout: pages left, text in the middle,
contents right.

What is wider than a phone (code, tables) scrolls inside itself and shows a shaded right edge until its end.

## Elevation & Depth

Flat. Depth is overprint: one ink over the other. Grounds separate by tone (paper, wash, a full ink), never by a
shadow.

## Shapes

Circles and pills come from the mark, two overlapping discs. The three-party block on the landing page has 14px
corners. Rules are 2px ink above a group, 1px `line` between rows. No side stripes.

## Components

### Buttons
- **Primary:** an ink pill, 50px high; red on hover; shrinks to 0.97 when pressed.
- **Outline:** a 2px ink ring; cyan on hover.
- **Focus:** a 3px ring in cyan text, 2 to 3px off the edge, on everything that takes focus.

### Navigation
- **Docs:** a plain list; the current page is a red pill.
- **Phone:** one 2px rule under both bars.

### Code
- **Block:** wash ground, ink text, bold commands; prompt, comments and output in `soft`.
- **Inline:** a 4px wash chip. An option such as `--reason` never breaks after its hyphens.

### The cipher
- Two layers of letters in the two inks and a filter that shows one of three texts. "Look as" picks whose key it is; the
  filter can be dragged sideways, and a vertical swipe scrolls the page.
- The first, fourth and fifth line have no letters with descenders, because the box cuts below them.

### The request diagram
- Lanes and arrows on a wide screen, a stacked list on a phone. The public step is cyan, the step that decrypts red.

## Do's and Don'ts

### Do:
- **Do** check both modes; the inks stay the same, the paper changes.
- **Do** put `on-ink` text on an ink, in both modes.
- **Do** keep the site free of style attributes and inline styles; its CSP blocks them.

### Don't:
- **Don't** use an ink as decoration, or for a link.
- **Don't** set code on a dark slab in light mode.
- **Don't** use Martian Mono outside the cipher.
- **Don't** add a third colour.
