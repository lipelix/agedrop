/**
 * Renders a Mermaid `sequenceDiagram` block as an HTML list while the site is built, so readers load no diagram
 * library. GitHub draws the same block itself. On a wide screen the list is laid out as lanes and arrows (.seq in
 * theme/style.css); on a phone it stays a list. Only what the docs use is supported: participants, `->>`, `-->>` and
 * `Note over`. Anything else fails the build.
 */
const MAX_LANES = 4;

type Step =
  | { kind: "message"; from: number; to: number; dashed: boolean; text: string }
  | { kind: "note"; at: number; text: string };

const escape = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function parse(source: string): { lanes: string[]; steps: Step[] } {
  const ids: string[] = [];
  const lanes: string[] = [];
  const steps: Step[] = [];
  const lane = (id = ""): number => {
    const index = ids.indexOf(id);
    if (index === -1) throw new Error(`sequence diagram: unknown participant ${id}`);
    return index;
  };

  const [first, ...lines] = source
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
  if (first !== "sequenceDiagram")
    throw new Error(`only sequenceDiagram is supported, not ${first ?? "nothing"}`);

  for (const line of lines) {
    const participant = /^participant (\w+)(?: as (.+))?$/.exec(line);
    const message = /^(\w+)(--?)>>(\w+): (.+)$/.exec(line);
    const note = /^Note over (\w+): (.+)$/.exec(line);
    if (participant) {
      const [, id = "", name = id] = participant;
      ids.push(id);
      lanes.push(name);
    } else if (message) {
      const [, from, dash, to, text = ""] = message;
      steps.push({ kind: "message", from: lane(from), to: lane(to), dashed: dash === "--", text });
    } else if (note) {
      const [, at, text = ""] = note;
      steps.push({ kind: "note", at: lane(at), text });
    } else {
      throw new Error(`sequence diagram: cannot read "${line}"`);
    }
  }
  if (lanes.length < 2 || lanes.length > MAX_LANES) {
    throw new Error(
      `sequence diagram: needs 2 to ${String(MAX_LANES)} participants, has ${String(lanes.length)}`,
    );
  }
  return { lanes, steps };
}

export function renderSequence(source: string): string {
  const { lanes, steps } = parse(source);
  const name = (index: number): string => escape(lanes[index] ?? "");

  const items = steps.map((step) => {
    const classes = ["seq__step"];
    let who: string;
    if (step.kind === "note") {
      classes.push("seq__step--note", `seq__at-${String(step.at + 1)}`);
      who = name(step.at);
    } else if (step.from === step.to) {
      classes.push("seq__step--self", `seq__at-${String(step.from + 1)}`);
      who = name(step.from);
    } else {
      const [left, right] = [Math.min(step.from, step.to), Math.max(step.from, step.to)];
      classes.push(
        "seq__step--message",
        `seq__from-${String(left + 1)}`,
        `seq__to-${String(right + 1)}`,
      );
      if (step.to < step.from) classes.push("seq__step--back");
      if (step.dashed) classes.push("seq__step--dashed");
      who = `${name(step.from)} to ${name(step.to)}`;
    }
    return `<li class="${classes.join(" ")}"><span class="seq__who">${who}</span> <span class="seq__text">${escape(step.text)}</span></li>`;
  });

  return [
    `<div class="seq seq--${String(lanes.length)}" v-pre>`,
    `<div class="seq__lanes" aria-hidden="true">${lanes.map((_, i) => `<div class="seq__lane"><span>${name(i)}</span></div>`).join("")}</div>`,
    `<ol class="seq__steps">${items.join("")}</ol>`,
    "</div>\n",
  ].join("");
}
