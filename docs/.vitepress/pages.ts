/**
 * The pages of doc.agedrop.dev, in sidebar order. Each is a Markdown file that also reads well on GitHub, so nothing
 * is written twice. A file that is not listed here is not on the site; the build fails for a page in docs/ that is
 * neither listed nor excluded.
 */
export interface Page {
  /** Path in the repository. */
  file: string;
  /** Path on the site, without a leading slash; "index" is the front page. */
  slug: string;
  /** Sidebar text. */
  text: string;
  /** For search results and link previews. */
  description: string;
}

export interface Group {
  text: string;
  pages: Page[];
}

export const groups: Group[] = [
  {
    text: "Start here",
    pages: [
      {
        file: "docs/README.md",
        slug: "index",
        text: "Overview",
        description:
          "Documentation for agedrop: secrets as age files in git that agents can ask for and never read.",
      },
      {
        file: "docs/getting-started.md",
        slug: "getting-started",
        text: "Getting started",
        description: "Set up a repository, add a secret and use it on a laptop and a server.",
      },
      {
        file: "docs/concepts.md",
        slug: "concepts",
        text: "Concepts",
        description: "Recipients, identities, scopes, the lock file, and what agedrop does not do.",
      },
      {
        file: "docs/requests.md",
        slug: "requests",
        text: "Requests",
        description: "How an agent asks for a secret it never sees, and what generate is for.",
      },
    ],
  },
  {
    text: "Use it",
    pages: [
      {
        file: "docs/guides.md",
        slug: "guides",
        text: "Guides",
        description:
          "Servers, GitHub Actions, Docker Compose, systemd, importing a .env file, rotating and removing.",
      },
      {
        file: "docs/agents.md",
        slug: "agents",
        text: "For AI agents",
        description:
          "Rules for an AI agent that needs secrets, and text to paste into its instructions.",
      },
      {
        file: "docs/web-ui.md",
        slug: "web-ui",
        text: "Web UI",
        description:
          "Add secrets and answer requests from a browser or a phone at app.agedrop.dev.",
      },
      {
        file: "docs/owner-passkey.md",
        slug: "owner-passkey",
        text: "Owner passkey",
        description: "Read values in the browser with Face ID or Touch ID, and recover a lost key.",
      },
      {
        file: "docs/notifications.md",
        slug: "notifications",
        text: "Notifications",
        description: "Hear about new requests through ntfy, a webhook or Web Push.",
      },
    ],
  },
  {
    text: "Look it up",
    pages: [
      {
        file: "docs/cli.md",
        slug: "cli",
        text: "Command reference",
        description: "Every agedrop command, option, environment variable and exit code.",
      },
      {
        file: "docs/troubleshooting.md",
        slug: "troubleshooting",
        text: "Troubleshooting",
        description: "What an agedrop error message means and how to fix it.",
      },
      {
        file: "SPEC.md",
        slug: "spec",
        text: "Format spec",
        description:
          "The exact agedrop format, draft v0: files, commands, requests and security notes.",
      },
      {
        file: "CHANGELOG.md",
        slug: "changelog",
        text: "Changelog",
        description: "What changed in each release of agedrop.",
      },
    ],
  },
];

export const pages: Page[] = groups.flatMap((group) => group.pages);

/** Markdown that is for people working on agedrop, or not a page at all. Links to it go to GitHub. */
export const notOnTheSite = [
  "README.md",
  "AGENTS.md",
  "CONTRIBUTING.md",
  "DESIGN.md",
  "PRODUCT.md",
  "SECURITY.md",
  "docs/decisions.md",
  "site/**",
];
