// Finding to-dos in a page's Markdown, and the edit that ticks one. Pure, so it is tested alone.

export type Task = {
  // 0-based line in the Markdown.
  line: number;
  // The whole line as written, to find it again before an edit.
  raw: string;
  done: boolean;
  // What the task says, without its tags and Markdown marks.
  text: string;
  // `#tags` on the line, without the `#`.
  tags: string[];
};

// A list item whose first thing is a checkbox: `- [ ] Call Sam`, `  * [x] Done`, `1. [ ] One`.
const TASK = /^(\s*(?:[-*+]|\d+[.)])\s+)\[([ xX])\](?=\s|$)(.*)$/;
const FENCE = /^\s*(`{3,}|~{3,})/;
// Obsidian's tags: letters, digits, _ - /, and not only digits.
const TAG = /(^|\s)#([\p{L}\p{N}_/-]*[\p{L}_/-][\p{L}\p{N}_/-]*)/gu;

// What a task says, readable in a table cell: links as their text, marks dropped.
export function plainText(s: string): string {
  return s
    .replace(TAG, "$1")
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, (_, target: string) => target.split("#")[0] ?? target)
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|==|~~)(.+?)\1/g, "$2")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/\s\^[A-Za-z0-9-]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function findTasks(markdown: string): Task[] {
  const tasks: Task[] = [];
  let fence: string | null = null;
  const lines = markdown.split("\n");
  lines.forEach((raw, line) => {
    const opening = FENCE.exec(raw)?.[1];
    if (opening) {
      if (fence === null) fence = opening[0] ?? null;
      else if (opening[0] === fence) fence = null;
      return;
    }
    if (fence !== null) return;
    const m = TASK.exec(raw);
    if (!m) return;
    const rest = m[3] ?? "";
    const tags = [...rest.matchAll(TAG)].map((t) => t[2] ?? "").filter(Boolean);
    tasks.push({ line, raw, done: m[2] !== " ", text: plainText(rest), tags: unique(tags) });
  });
  return tasks;
}

// A page's own tags: its `tags` (or `tag`) property, as a list or "a, b" / "#a #b".
export function pageTags(properties: Record<string, unknown> | null | undefined): string[] {
  if (!properties) return [];
  const key =
    Object.keys(properties).find((k) => k.toLowerCase() === "tags") ??
    Object.keys(properties).find((k) => k.toLowerCase() === "tag");
  const value = key === undefined ? null : properties[key];
  const list = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[,\s]+/)
      : [];
  return unique(
    list
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.trim().replace(/^#/, ""))
      .filter(Boolean),
  );
}

export function unique(list: readonly string[]): string[] {
  const seen = new Set<string>();
  return list.filter((t) => {
    const k = t.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// The line with its box ticked or cleared.
export function withBox(raw: string, done: boolean): string {
  return raw.replace(
    TASK,
    (_, lead: string, _box: string, rest: string) => `${lead}[${done ? "x" : " "}]${rest}`,
  );
}

function count(haystack: string, needle: string): number {
  let n = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + 1)) n++;
  return n;
}

// `doc.updateBody` replaces text that occurs once, so the task's line is taken with as many
// lines around it as make it unique. Null when the task is not where it was, or nothing does.
export function toggleEdit(
  markdown: string,
  task: Pick<Task, "line" | "raw">,
  done: boolean,
): { oldStr: string; newStr: string } | null {
  const lines = markdown.split("\n");
  const line = locate(lines, task);
  if (line === null) return null;
  const raw = lines[line] ?? "";
  for (let around = 0; around <= 6; around++) {
    for (const [before, after] of [
      [0, around],
      [around, 0],
      [around, around],
    ] as const) {
      const from = Math.max(0, line - before);
      const to = Math.min(lines.length - 1, line + after);
      const oldStr = lines.slice(from, to + 1).join("\n");
      if (oldStr.trim() === "" || count(markdown, oldStr) !== 1) continue;
      const changed = lines.slice(from, to + 1);
      changed[line - from] = withBox(raw, done);
      return { oldStr, newStr: changed.join("\n") };
    }
  }
  return null;
}

// Where the task's line is now: on its line still, else the same text nearest to it.
export function locate(lines: readonly string[], task: Pick<Task, "line" | "raw">): number | null {
  if (lines[task.line] === task.raw) return task.line;
  let best: number | null = null;
  lines.forEach((l, i) => {
    if (l === task.raw && (best === null || Math.abs(i - task.line) < Math.abs(best - task.line)))
      best = i;
  });
  return best;
}

// The whole Markdown with the task ticked, when no edit can name it alone.
export function toggled(markdown: string, task: Pick<Task, "line" | "raw">, done: boolean) {
  const lines = markdown.split("\n");
  const line = locate(lines, task);
  if (line === null) return null;
  lines[line] = withBox(lines[line] ?? "", done);
  return lines.join("\n");
}
