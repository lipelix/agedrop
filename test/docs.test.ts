/** The documentation: its links on GitHub and on doc.agedrop.dev, its diagram, and the site's response headers. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";
import { describe, expect, it } from "vitest";
import { headersFile } from "../docs/.vitepress/headers.js";
import { githubSlug, ROOT, siteHref } from "../docs/.vitepress/links.js";
import { notOnTheSite, pages } from "../docs/.vitepress/pages.js";
import { renderSequence } from "../docs/.vitepress/sequence.js";

const withoutCode = (file: string): string =>
  readFileSync(`${ROOT}${file}`, "utf8").replace(/^ *```[\s\S]*?^ *```/gm, "");

const headings = (file: string): Set<string> =>
  new Set(
    [...withoutCode(file).matchAll(/^#{1,6} (.+)$/gm)].map(([, heading = ""]) =>
      githubSlug(heading.replace(/`/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")),
    ),
  );

const docs = readdirSync(`${ROOT}docs`).filter((file) => file.endsWith(".md"));
const files = [
  "README.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "SPEC.md",
  "CHANGELOG.md",
  ...docs.map((f) => `docs/${f}`),
];

describe("documentation links", () => {
  it.each(files)("%s links to files and headings that exist", (file) => {
    for (const [, href = ""] of withoutCode(file).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?|mailto):/.test(href)) continue;
      const [path = "", fragment] = href.split("#");
      const target = path === "" ? file : posix.join(posix.dirname(file), path);
      expect(existsSync(`${ROOT}${target}`), href).toBe(true);
      if (fragment !== undefined) expect([...headings(target)], href).toContain(fragment);
    }
  });

  it("lead to a page of the site, or to GitHub for a file that is not on it", () => {
    expect(siteHref("requests.md#file-a-request", "docs/cli.md")).toBe(
      "/requests.md#file-a-request",
    );
    expect(siteHref("../SPEC.md", "docs/README.md")).toBe("/spec.md");
    expect(siteHref("docs/README.md", "CHANGELOG.md")).toBe("/");
    expect(siteHref("../SECURITY.md", "docs/cli.md")).toBe(
      "https://github.com/lipelix/agedrop/blob/main/SECURITY.md",
    );
    expect(siteHref("docs/", "CHANGELOG.md")).toBe(
      "https://github.com/lipelix/agedrop/tree/main/docs/",
    );
    expect(siteHref("#exec", "docs/cli.md")).toBe("#exec");
    expect(siteHref("https://age-encryption.org", "docs/cli.md")).toBe(
      "https://age-encryption.org",
    );
    expect(() => siteHref("gone.md", "docs/cli.md")).toThrow("not in the repository");
  });
});

/** Files that send a reader to the documentation site: the landing page, the Markdown, the CLI and what it writes. */
const linkingFiles = [
  "site/index.html",
  ...files,
  ...readdirSync(`${ROOT}src`, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts"))
    .map((file) => `src/${file}`),
];

describe("links to doc.agedrop.dev", () => {
  const links = linkingFiles.flatMap((file) =>
    [
      ...readFileSync(`${ROOT}${file}`, "utf8").matchAll(
        /https:\/\/doc\.agedrop\.dev(?:\/([\w-]*))?(?:#([\w-]+))?/g,
      ),
    ].map(([url, slug = "", fragment]) => ({ file, url, slug: slug || "index", fragment })),
  );

  it("are on the landing page, in the README and in the CLI", () => {
    const from = new Set(links.map((link) => link.file));
    for (const file of ["site/index.html", "README.md", "src/cli/run.ts"])
      expect(from, file).toContain(file);
  });

  it.each(links)("$file: $url is a page and heading that exist", ({ slug, fragment, url }) => {
    const page = pages.find((candidate) => candidate.slug === slug);
    expect(page, url).toBeDefined();
    if (fragment !== undefined && page !== undefined)
      expect([...headings(page.file)], url).toContain(fragment);
  });
});

describe("documentation site", () => {
  it("lists every page in docs/ once, or says it is not on the site", () => {
    const listed = [...pages.map((page) => page.file), ...notOnTheSite];
    for (const file of docs) expect(listed.filter((f) => f === `docs/${file}`)).toHaveLength(1);
    for (const page of pages) expect(existsSync(`${ROOT}${page.file}`), page.file).toBe(true);
    expect(new Set(pages.map((page) => page.slug)).size).toBe(pages.length);
  });

  it("draws a sequence diagram as a list of steps", () => {
    const html = renderSequence(
      "sequenceDiagram\n  participant A as Agent\n  participant Y as You\n  A->>Y: ask <this>\n  Y-->>A: ok\n  Note over Y: done\n",
    );
    expect(html.match(/<li /g)).toHaveLength(3);
    expect(html).toContain('Agent to You</span> <span class="seq__text">ask &lt;this&gt;');
    expect(html).toContain("seq__step--back seq__step--dashed");
  });

  it("refuses a diagram it cannot draw", () => {
    expect(() => renderSequence("flowchart LR\n  A --> B")).toThrow("only sequenceDiagram");
    expect(() =>
      renderSequence("sequenceDiagram\n  participant A\n  participant B\n  loop often"),
    ).toThrow("loop often");
    expect(() => renderSequence("sequenceDiagram\n  participant A\n  A->>B: hi")).toThrow(
      "unknown participant B",
    );
  });

  it("allows inline scripts by hash and no inline styles", () => {
    const headers = headersFile([
      '<script>a()</script><script src="/x.js"></script>',
      "<script>a()</script>",
    ]);
    const csp = headers.split("\n").find((line) => line.includes("Content-Security-Policy")) ?? "";
    expect(csp.match(/'sha256-[^']+'/g)).toHaveLength(1);
    expect(csp).toContain("default-src 'none'");
    expect(csp).not.toContain("unsafe-inline");
    expect(() => headersFile(['<p style="color:red">'])).toThrow("style attribute");
  });
});
