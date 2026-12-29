/** Links in the Markdown are written for GitHub. These functions say where they lead on the site. */
import { existsSync } from "node:fs";
import { posix } from "node:path";
import { fileURLToPath } from "node:url";
import { pages } from "./pages.js";

export const REPOSITORY = "https://github.com/lipelix/agedrop";
export const ROOT = fileURLToPath(new URL("../../", import.meta.url));

const slugs = new Map(pages.map((page) => [page.file, page.slug]));

/** GitHub's heading anchors, so a link with a #fragment works in both places. */
export function githubSlug(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "")
    .replace(/ /g, "-");
}

/**
 * The href for a link found in `file` (a path in the repository): a page of the site, or the file on GitHub.
 * Throws when the file does not exist. External links and #fragments stay as they are.
 */
export function siteHref(href: string, file: string): string {
  if (/^([a-z][a-z+.-]*:|#|\/\/)/i.test(href)) return href;
  const [path = "", fragment] = href.split("#");
  const target = posix.join(posix.dirname(file), decodeURIComponent(path));
  const hash = fragment === undefined ? "" : `#${fragment}`;
  const slug = slugs.get(target);
  if (slug !== undefined) return `/${slug === "index" ? "" : `${slug}.md`}${hash}`;
  if (target.startsWith("../") || !existsSync(`${ROOT}${target}`)) {
    throw new Error(`${file} links to ${href}, which is not in the repository`);
  }
  return `${REPOSITORY}/${target.endsWith("/") ? "tree" : "blob"}/main/${target}${hash}`;
}
