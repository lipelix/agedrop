/**
 * Code colours: the roles of the landing page's code blocks (site/styles.css), as a Shiki theme. The colours are
 * CSS variables and end up as classes, not style attributes, so the site's CSP needs no 'unsafe-inline'.
 */
import type { MarkdownOptions } from "vitepress";

type Transformer = NonNullable<MarkdownOptions["codeTransformers"]>[number];
type Lines = Parameters<NonNullable<Transformer["tokens"]>>[0];
type Token = Lines[number][number];

const color = (role: string): string => `var(--hl-${role})`;

const role = (
  name: string,
  scope: string[],
): { scope: string[]; settings: { foreground: string } } => ({
  scope,
  settings: { foreground: color(name) },
});

export const twoInks = {
  name: "agedrop-two-inks",
  type: "light" as const,
  fg: color("text"),
  bg: color("ground"),
  settings: [
    role("comment", ["comment", "punctuation.definition.comment"]),
    role("cmd", [
      "entity.name.function",
      "entity.name.command",
      "support.function",
      "keyword.control",
      "storage",
    ]),
    role("flag", [
      "constant.other.option",
      "constant.language",
      "constant.numeric",
      "keyword.operator",
    ]),
    role("arg", ["string.unquoted.argument", "variable"]),
    role("str", [
      "string.quoted",
      "string.template",
      "string.unquoted.plain",
      "punctuation.definition.string",
    ]),
    role("head", ["entity.name.section", "support.type.property-name.table", "markup.heading"]),
    role("key", [
      "variable.other.key",
      "support.type.property-name",
      "entity.name.tag",
      "keyword.other.definition.ini",
    ]),
  ],
};

/** Commands whose first word is a subcommand. */
const WITH_SUBCOMMANDS = new Set(["agedrop", "git", "npm", "npx", "gh", "docker"]);

function markSubcommands(line: Token[]): Token[] {
  let expected = false;
  return line.flatMap((token) => {
    const text = token.content.trim();
    if (text === "") return [token];
    const [, space = "", word = "", rest = ""] =
      /^(\s*)([a-z][a-z-]*)(.*)$/s.exec(token.content) ?? [];
    const found = expected && word !== "";
    expected = token.color === color("cmd") && WITH_SUBCOMMANDS.has(text);
    if (!found) return [token];
    const start = token.offset + space.length;
    return [
      { ...token, content: space },
      { ...token, content: word, offset: start, color: color("sub") },
      { ...token, content: rest, offset: start + word.length },
    ].filter((part) => part.content !== "");
  });
}

/** Shell commands get their subcommand marked; in a `console` block the `$` lines are commands, the rest is output. */
export const commands: Transformer = {
  name: "agedrop:commands",
  tokens(lines) {
    const { lang } = this.options;
    if (lang === "sh") return lines.map(markSubcommands);
    if (lang !== "console") return lines;
    return lines.map((line) => {
      const text = line.map((token) => token.content).join("");
      const offset = line[0]?.offset ?? 0;
      if (!text.startsWith("$ ")) return [{ content: text, offset, color: color("output") }];
      const { tokens } = this.codeToTokens(text.slice(2), { lang: "sh", theme: twoInks });
      const command = (tokens[0] ?? []).map((token) => ({
        ...token,
        offset: token.offset + offset + 2,
      }));
      return [{ content: "$ ", offset, color: color("prompt") }, ...markSubcommands(command)];
    });
  },
};

/** `style="color:var(--hl-str)"` becomes `class="hl-str"`. */
export const classesNotStyles: Transformer = {
  name: "agedrop:classes-not-styles",
  pre(node) {
    delete node.properties.style;
  },
  span(node) {
    const { style } = node.properties;
    if (typeof style !== "string") return;
    const found = /^color:var\(--(hl-[a-z]+)\)$/.exec(style)?.[1];
    if (found === undefined) throw new Error(`unexpected highlight style: ${style}`);
    delete node.properties.style;
    this.addClassToHast(node, found);
  },
};
