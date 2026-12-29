---
version: 1
slug: "docs-vitepress-theme-style-css"
primary_target: "docs/.vitepress/theme/style.css"
related_targets: ["docs/.vitepress/config.ts","docs/.vitepress/sequence.ts","docs/.vitepress/highlight.ts"]
---

# Surface brief: doc.agedrop.dev

Scope: the documentation site, mode Read. Audience: people setting agedrop up on a laptop, a server or in CI, and people sent here by an error message or by their agent. Primary action: find the page or the command and read it. The text is the Markdown in the repository; the site adds order, search and looks, no copy of its own except the 404 page. Built with VitePress and styled in CSS only.

## Direction contract

THESIS: the two-ink world of agedrop.dev (`site/styles.css`) with the volume down: a white page where an ink appears only when it says something.
OWN-WORLD: the overlapping-discs mark, Host Grotesk, near-black text on white. Red marks where you are (current page, the filter) and what only a key holder does; cyan marks what is public. Code sits on a pale wash in Google Sans Code, never on a dark slab. Dark mode is the same page on near-black.
STORY: find the page on the left, read in the middle, jump on the right.
FIRST VIEWPORT: a plain page list with the current page in a red pill, the title at up to 3.5rem, the first paragraph, contents on the right. On a phone the bar, then the page.
FORM: an extension of the landing page's world, seen by the owner as part of the same variant; seed: none (pinned) "1 - ale jeste uprav pismo v code block". Tokens are copied from `site/styles.css`; change both together.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
