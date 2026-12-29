/**
 * Code colours: the roles of the landing page's code blocks (site/styles.css), as a Shiki theme. The colours are
 * CSS variables and end up as classes, not style attributes, so the site's CSP needs no 'unsafe-inline'.
 */
import type { MarkdownOptions } from "vitepress";

type Transformer = NonNullable<MarkdownOptions["codeTransformers"]>[number];

const role = (
  name: string,
  scope: string[],
): { scope: string[]; settings: { foreground: string } } => ({
  scope,
  settings: { foreground: `var(--hl-${name})` },
});

export const carbon = {
  name: "agedrop-carbon",
  type: "dark" as const,
  fg: "var(--hl-text)",
  bg: "var(--hl-ground)",
  settings: [
    role("comment", ["comment", "punctuation.definition.comment"]),
    role("prompt", ["punctuation.separator.prompt", "entity.other.prompt-prefix"]),
    role("output", ["meta.output"]),
    role("cmd", [
      "entity.name.function",
      "entity.name.command",
      "support.function",
      "keyword.control",
      "storage",
      "entity.name.section",
      "entity.other.attribute-name.table",
      "support.type.property-name.table",
      "markup.heading",
    ]),
    role("flag", [
      "constant.other.option",
      "constant.language",
      "constant.numeric",
      "keyword.operator",
    ]),
    role("arg", [
      "string.unquoted.argument",
      "variable",
      "support.type.property-name",
      "entity.name.tag",
      "keyword.other.definition.ini",
    ]),
    role("str", [
      "string.quoted",
      "string.template",
      "string.unquoted.plain",
      "punctuation.definition.string",
    ]),
  ],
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
    const color = /^color:var\(--(hl-[a-z]+)\)$/.exec(style)?.[1];
    if (color === undefined) throw new Error(`unexpected highlight style: ${style}`);
    delete node.properties.style;
    this.addClassToHast(node, color);
  },
};
