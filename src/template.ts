/**
 * Minimal template engine for the files in src/templates.
 *
 *   {{field}}                 escaped text            {{{field}}}   raw HTML
 *   {{date field}}            "June 12, 2026"         {{> name}}    partial
 *   {{empty field}}           adds the hide-me class when the field is blank
 *   {{{srcset field "100vw"}}} responsive image attributes
 *   {{#if field}}..{{else}}..{{/if}}      {{#each list}}..{{/each}}
 */
export type Data = Record<string, unknown>;
type Render = (scope: Data[]) => string;

const TOKEN = /\{\{\{(.+?)\}\}\}|\{\{(.+?)\}\}/g;
const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" };

export const escapeHtml = (value: unknown): string =>
  value === null || value === undefined ? "" : String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]!);

function lookup(scope: Data[], path: string): unknown {
  const top = scope[scope.length - 1]!;
  if (path === ".") return top;
  const [head, ...rest] = path.split(".") as [string, ...string[]];
  for (let i = scope.length - 1; i >= 0; i--) {
    if (head in scope[i]!) {
      return rest.reduce<unknown>((v, key) => (v as Data | null | undefined)?.[key], scope[i]![head]);
    }
  }
  return undefined;
}

const isBlank = (v: unknown): boolean =>
  v === null || v === undefined || v === false || v === "" || (Array.isArray(v) && v.length === 0);

/** CMS dates are calendar dates stored as UTC timestamps, so format them in UTC. */
export function formatDate(value: unknown): string {
  const date = new Date(String(value));
  if (isBlank(value) || Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });
}

function expression(source: string, raw: boolean): Render {
  const [first, ...args] = source.trim().split(/\s+(.*)/).filter(Boolean) as [string, ...string[]];
  const arg = args[0];
  if (arg === undefined) {
    return (s) => (raw ? String(lookup(s, first) ?? "") : escapeHtml(lookup(s, first)));
  }
  if (first === "date") return (s) => escapeHtml(formatDate(lookup(s, arg)));
  if (first === "empty") return (s) => (isBlank(lookup(s, arg)) ? " w-dyn-bind-empty" : "");
  if (first === "srcset") {
    const match = /^(\S+) "(.*)"$/.exec(arg);
    if (!match) throw new Error(`Bad srcset: ${source}`);
    return (s) => {
      const image = lookup(s, match[1]!) as { srcset?: string } | null | undefined;
      return image?.srcset ? ` sizes="${match[2]}" srcset="${escapeHtml(image.srcset)}"` : "";
    };
  }
  throw new Error(`Unknown helper: ${source}`);
}

export function compile(source: string, partials: Record<string, string> = {}): (data: Data) => string {
  const full = source.replace(/\{\{> (\w+)\}\}/g, (_, name: string) => {
    const partial = partials[name];
    if (partial === undefined) throw new Error(`Unknown partial: ${name}`);
    return partial.trimEnd();
  });

  type Block = { kind: string; path: string; body: Render[]; other: Render[] | null };
  const root: Block = { kind: "root", path: "", body: [], other: null };
  const stack = [root];
  const push = (r: Render) => {
    const block = stack[stack.length - 1]!;
    (block.other ?? block.body).push(r);
  };
  const run = (parts: Render[], scope: Data[]) => parts.map((p) => p(scope)).join("");

  let end = 0;
  for (const match of full.matchAll(TOKEN)) {
    const text = full.slice(end, match.index);
    if (text) push(() => text);
    end = match.index + match[0].length;

    const tag = (match[1] ?? match[2])!.trim();
    const open = /^#(if|each) (\S+)$/.exec(tag);
    if (open) {
      stack.push({ kind: open[1]!, path: open[2]!, body: [], other: null });
    } else if (tag === "else") {
      stack[stack.length - 1]!.other = [];
    } else if (tag.startsWith("/")) {
      const block = stack.pop()!;
      if (block.kind !== tag.slice(1)) throw new Error(`Mismatched {{${tag}}}`);
      push(
        block.kind === "if"
          ? (s) => run(isBlank(lookup(s, block.path)) ? (block.other ?? []) : block.body, s)
          : (s) => ((lookup(s, block.path) as Data[] | undefined) ?? []).map((v) => run(block.body, [...s, v])).join(""),
      );
    } else {
      push(expression(tag, match[1] !== undefined));
    }
  }
  if (stack.length !== 1) throw new Error(`Unclosed {{#${stack[stack.length - 1]!.kind}}}`);
  const tail = full.slice(end);
  if (tail) push(() => tail);
  return (data) => run(root.body, [data]);
}

/** Marks links to the page being viewed, as the site's stylesheet expects. */
export function markCurrent(html: string, path: string): string {
  return html.replaceAll(new RegExp(`(<a [^>]*?href="${escapeHtml(path).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}")((?: [^>]*?)? class="[^"]*)"`, "g"),
    '$1 aria-current="page"$2 w--current"');
}
