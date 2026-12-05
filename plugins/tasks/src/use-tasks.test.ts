import { expect, test } from "bun:test";

import { findTasks } from "./tasks.ts";
import { byPage, bySection, recentOpen, recordSeen, seenKey } from "./use-tasks.ts";
import type { Row } from "./use-tasks.ts";

const page = (stamp: string, md: string) => ({ stamp, tasks: findTasks(md) });

test("the first time, tasks count as added when their page last changed", () => {
  const seen = recordSeen(
    {},
    new Map([
      ["old", page("2026-01-01T00:00:00Z", "- [ ] A\n- [ ] B")],
      ["new", page("2026-06-01T00:00:00Z", "- [x] C")],
    ]),
    9e12,
    true,
  );
  const jan = Date.parse("2026-01-01T00:00:00Z");
  expect(seen[seenKey("old", "- [ ] A")]).toBe(jan);
  expect(seen[seenKey("old", "- [ ] B")]).toBe(jan + 1);
  expect(seen[seenKey("new", "- [ ] C")]).toBe(Date.parse("2026-06-01T00:00:00Z"));
});

test("after that, a new task is as new as now; ticking or moving it keeps its time", () => {
  const first = recordSeen({}, new Map([["p", page("2026-01-01T00:00:00Z", "- [ ] A")]]), 5, true);
  const later = recordSeen(first, new Map([["p", page("x", "- [ ] B\n- [x] A")]]), 7e12, false);
  expect(later[seenKey("p", "- [ ] A")]).toBe(first[seenKey("p", "- [ ] A")]);
  expect(later[seenKey("p", "- [ ] B")]).toBe(7e12);
  // Gone from the page: forgotten.
  const gone = recordSeen(later, new Map([["p", page("y", "- [ ] B")]]), 8e12, false);
  expect(gone[seenKey("p", "- [ ] A")]).toBeUndefined();
});

test("recent open tasks, newest first", () => {
  const row = (text: string, seenAt: number, done = false, line = 0) =>
    ({
      text,
      seenAt,
      done,
      line,
      raw: "",
      tags: [],
      docId: "d",
      page: "P",
      where: null,
      sectionId: "d",
      section: "S",
      sectionKind: "page",
      allTags: [],
    }) as Row;
  const rows = [row("a", 1), row("b", 3), row("c", 2, true), row("d", 3, false, 4), row("e", 0)];
  expect(recentOpen(rows, 3).map((r) => r.text)).toEqual(["d", "b", "a"]);
});

test("by page: each page's newest first, the page with the newest task first", () => {
  const row = (docId: string, seenAt: number, line = 0) =>
    ({
      text: `${docId}${seenAt}`,
      seenAt,
      done: false,
      line,
      raw: "",
      tags: [],
      docId,
      page: docId,
      where: null,
      sectionId: docId,
      section: "S",
      sectionKind: "page",
      allTags: [],
    }) as Row;
  const groups = byPage([row("a", 1), row("b", 5), row("a", 9), row("b", 2)]);
  expect(groups.map((g) => [g.docId, g.tasks.map((t) => t.seenAt)])).toEqual([
    ["a", [9, 1]],
    ["b", [5, 2]],
  ]);
});

test("by section: pages of one folder share a card, newest first", () => {
  const row = (docId: string, sectionId: string, seenAt: number) =>
    ({
      text: docId,
      seenAt,
      done: false,
      line: 0,
      raw: "",
      tags: [],
      docId,
      page: docId,
      where: null,
      sectionId,
      section: sectionId,
      sectionKind: sectionId === docId ? "page" : "folder",
      allTags: [],
    }) as Row;
  const sections = bySection([
    row("todo", "dash", 5),
    row("tax", "dash", 9),
    row("cafes", "places", 1),
    row("solo", "solo", 7),
  ]);
  expect(sections.map((s) => [s.id, s.kind, s.count, s.pages.map((p) => p.docId)])).toEqual([
    ["dash", "folder", 2, ["tax", "todo"]],
    ["solo", "page", 1, ["solo"]],
    ["places", "folder", 1, ["cafes"]],
  ]);
});
