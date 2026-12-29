/**
 * doc.agedrop.dev, built from the Markdown in docs/, SPEC.md and CHANGELOG.md. The files stay plain Markdown that
 * GitHub renders too: what the site needs beyond that (page order, descriptions, link targets) is in this directory.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vitepress";
import { headersFile } from "./headers.js";
import { classesNotStyles, commands, twoInks } from "./highlight.js";
import { githubSlug, REPOSITORY, ROOT, siteHref } from "./links.js";
import { groups, notOnTheSite, pages } from "./pages.js";
import { renderSequence } from "./sequence.js";

const ORIGIN = "https://doc.agedrop.dev";

const { version } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as {
  version: string;
};
const favicon = readFileSync(join(ROOT, "site/assets/mark.svg"), "utf8").trim();
const bySource = new Map(pages.map((page) => [page.file, page]));

const mark =
  '<svg class="mark" viewBox="0 0 34 24" aria-hidden="true"><circle class="mark__red" cx="12" cy="12" r="11"/>' +
  '<circle class="mark__cyan" cx="22" cy="12" r="11"/></svg>';

export default defineConfig({
  title: "agedrop docs",
  description:
    "Documentation for agedrop: secrets as age files in git that agents can ask for and never read.",
  lang: "en",

  srcDir: "..",
  srcExclude: notOnTheSite,
  rewrites: Object.fromEntries(pages.map((page) => [page.file, `${page.slug}.md`])),
  outDir: "../dist-docs",
  cacheDir: "../node_modules/.cache/vitepress",
  cleanUrls: true,
  metaChunk: true,
  appearance: { disableTransition: false }, // true injects a <style>, which the CSP blocks
  sitemap: { hostname: ORIGIN },
  vite: { build: { assetsInlineLimit: 0 } }, // Vite puts small fonts in the CSS as data: URLs, which the CSP blocks

  head: [
    [
      "link",
      {
        rel: "icon",
        type: "image/svg+xml",
        href: `data:image/svg+xml,${encodeURIComponent(favicon)}`,
      },
    ],
    ["meta", { name: "theme-color", media: "(prefers-color-scheme: light)", content: "#fcfcfd" }],
    ["meta", { name: "theme-color", media: "(prefers-color-scheme: dark)", content: "#0f1117" }],
    ["meta", { property: "og:type", content: "article" }],
    ["meta", { property: "og:site_name", content: "agedrop docs" }],
  ],

  markdown: {
    theme: twoInks,
    codeTransformers: [commands, classesNotStyles],
    anchor: { slugify: githubSlug },
    config(md) {
      md.core.ruler.push("agedrop-links", (state) => {
        const { realPath, path } = state.env as { realPath?: string; path: string };
        const file = (realPath ?? path).slice(ROOT.length);
        for (const token of state.tokens.flatMap((block) => block.children ?? [])) {
          const href = token.attrGet("href");
          if (token.type === "link_open" && href !== null)
            token.attrSet("href", siteHref(href, file));
        }
      });
      const fence = md.renderer.rules.fence;
      if (!fence) throw new Error("markdown-it has no fence rule");
      md.renderer.rules.fence = (tokens, index, ...rest) => {
        const token = tokens[index];
        return token?.info.trim() === "mermaid"
          ? renderSequence(token.content)
          : fence(tokens, index, ...rest);
      };
      const inlineCode = md.renderer.rules.code_inline;
      if (!inlineCode) throw new Error("markdown-it has no code_inline rule");
      md.renderer.rules.code_inline = (tokens, index, ...rest) => {
        // An option must not break after its hyphens; code too long for a table column may wrap in it.
        const html = inlineCode(tokens, index, ...rest).replace(
          /(?<=[\s>[|])--?[a-z][\w-]*/g,
          '<span class="option">$&</span>',
        );
        const long = (tokens[index]?.content.length ?? 0) > 25;
        return long ? html.replace("<code", '<code class="long"') : html;
      };
      md.renderer.rules.table_open = () =>
        '<div class="table" role="region" aria-label="Table" tabindex="0"><table>\n';
      md.renderer.rules.table_close = () => "</table></div>\n";
    },
  },

  transformPageData(page) {
    const description = bySource.get(page.filePath)?.description;
    return description === undefined ? undefined : { description };
  },

  transformHead({ page, pageData, assets }) {
    const font = assets.find((asset) =>
      /host-grotesk-latin-wght-normal\.[\w-]+\.woff2$/.test(asset),
    );
    if (font === undefined) throw new Error("the page font is not among the built assets");
    const url = `${ORIGIN}/${page === "index.md" ? "" : page.replace(/\.md$/, "")}`;
    return [
      ["link", { rel: "preload", href: font, as: "font", type: "font/woff2", crossorigin: "" }],
      ...(page === "404.md"
        ? []
        : ([
            ["link", { rel: "canonical", href: url }],
            ["meta", { property: "og:url", content: url }],
            ["meta", { property: "og:title", content: pageData.title }],
            ["meta", { property: "og:description", content: pageData.description }],
          ] satisfies [string, Record<string, string>][])),
    ];
  },

  // VitePress writes these two as style attributes. The CSP has no 'unsafe-inline', and nothing needs them:
  // theme/style.css sets the first, a script sets the second when the outline menu opens.
  transformHtml: (html) => html.replaceAll(/ style="(?:position:relative;|--vp-vh:0px;)"/g, ""),

  buildEnd({ pages: built, outDir }) {
    const missing = built.filter((file) => !bySource.has(file));
    if (missing.length > 0) {
      throw new Error(
        `list these in docs/.vitepress/pages.ts, as a page or as not on the site: ${missing.join(", ")}`,
      );
    }
    const assets = join(outDir, "assets");
    for (const file of readdirSync(assets).filter((name) => name.endsWith(".css"))) {
      if (readFileSync(join(assets, file), "utf8").includes("url(data:font"))
        throw new Error(`${file} has a font as a data: URL, which the site's CSP would block`);
    }
    const html = readdirSync(outDir)
      .filter((file) => file.endsWith(".html"))
      .map((file) => readFileSync(join(outDir, file), "utf8"));
    writeFileSync(join(outDir, "_headers"), headersFile(html));
  },

  themeConfig: {
    siteTitle: `${mark}agedrop <span class="mark__docs">docs</span>`,
    nav: [
      { text: "agedrop.dev", link: "https://agedrop.dev" },
      { text: "Web app", link: "https://app.agedrop.dev" },
      { text: `v${version}`, link: "/changelog" },
    ],
    sidebar: groups.map((group) => ({
      text: group.text,
      items: group.pages.map((page) => ({
        text: page.text,
        link: `/${page.slug === "index" ? "" : page.slug}`,
      })),
    })),
    socialLinks: [{ icon: "github", link: REPOSITORY, ariaLabel: "agedrop on GitHub" }],
    outline: { level: [2, 3], label: "On this page" },
    search: { provider: "local" },
    editLink: { pattern: `${REPOSITORY}/edit/main/:path`, text: "Edit this page on GitHub" },
    externalLinkIcon: false,
    notFound: {
      code: "404",
      title: "No page at this address",
      quote: "It may have moved. Search the docs, or start from the overview.",
      linkText: "Go to the overview",
      linkLabel: "Go to the documentation overview",
    },
  },
});
