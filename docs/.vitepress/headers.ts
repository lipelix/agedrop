/**
 * Cloudflare Pages response headers for doc.agedrop.dev, written after each build. VitePress puts two small scripts
 * inline (theme and platform, before first paint); each is allowed by its hash, taken from the pages just built.
 */
import { createHash } from "node:crypto";

export function headersFile(html: string[]): string {
  const hashes = new Set<string>();
  for (const page of html) {
    if (/<[^>]+\sstyle="/.test(page))
      throw new Error("a page has a style attribute, which its CSP would block");
    for (const [, script = ""] of page.matchAll(
      /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g,
    )) {
      hashes.add(`'sha256-${createHash("sha256").update(script, "utf8").digest("base64")}'`);
    }
  }
  const csp = [
    "default-src 'none'",
    ["script-src 'self'", ...[...hashes].sort()].join(" "),
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
  return `/*
  Content-Security-Policy: ${csp}
  Referrer-Policy: strict-origin-when-cross-origin
  X-Content-Type-Options: nosniff
  Cross-Origin-Opener-Policy: same-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains

/assets/*
  Cache-Control: public, max-age=31536000, immutable

# Previews and the pages.dev host stay out of search results; only doc.agedrop.dev is indexed.
https://:project.pages.dev/*
  X-Robots-Tag: noindex

https://:version.:project.pages.dev/*
  X-Robots-Tag: noindex
`;
}
