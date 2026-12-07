import { expect, test } from "bun:test";

import { findTasks, pageTags, plainText, toggled, toggleEdit, withBox } from "./tasks.ts";

test("finds open and done tasks in lists, not in code or tables", () => {
  const md = [
    "# Shopping",
    "- [ ] Muffins",
    "  * [x] Cheese slices #dairy",
    "1. [ ] Call **Sam** about [[Gigs/Summer tour|the gig]] #work #band",
    "- not a task [ ]",
    "| Shake | - [x] |",
    "```",
    "- [ ] in code",
    "```",
    "- [ ]",
  ].join("\n");
  const tasks = findTasks(md);
  expect(tasks.map((t) => [t.line, t.done, t.text, t.tags])).toEqual([
    [1, false, "Muffins", []],
    [2, true, "Cheese slices", ["dairy"]],
    [3, false, "Call Sam about the gig", ["work", "band"]],
    [9, false, "", []],
  ]);
});

test("a heading-like #1 is not a tag", () => {
  expect(findTasks("- [ ] Book #1 and #2a")[0]?.tags).toEqual(["2a"]);
});

test("plain text drops marks, links and block ids", () => {
  expect(plainText("Chicken ==200g== [site](https://x.y) [[Plan#Week]] ^abc-1")).toBe(
    "Chicken 200g site Plan",
  );
});

test("page tags from a list or a string", () => {
  expect(pageTags({ tags: ["gym", "#Workout", "gym"] })).toEqual(["gym", "Workout"]);
  expect(pageTags({ Tags: "a, #b c" })).toEqual(["a", "b", "c"]);
  expect(pageTags({ tag: "solo" })).toEqual(["solo"]);
  expect(pageTags({ type: "album" })).toEqual([]);
  expect(pageTags(null)).toEqual([]);
});

test("ticks and clears the box only", () => {
  expect(withBox("  - [ ] Ring [x] back", true)).toBe("  - [x] Ring [x] back");
  expect(withBox("- [X] Done", false)).toBe("- [ ] Done");
});

test("the edit is the line alone when it is unique", () => {
  const md = "- [ ] One\n- [ ] Two";
  expect(toggleEdit(md, { line: 1, raw: "- [ ] Two" }, true)).toEqual({
    oldStr: "- [ ] Two",
    newStr: "- [x] Two",
  });
});

test("a repeated line takes its neighbours along", () => {
  const md = "## Lunch\n- [ ] Leftovers\n\n## Dinner\n- [ ] Leftovers";
  const edit = toggleEdit(md, { line: 4, raw: "- [ ] Leftovers" }, true);
  expect(edit).not.toBeNull();
  if (!edit) return;
  expect(md.split(edit.oldStr).length).toBe(2);
  expect(md.replace(edit.oldStr, edit.newStr)).toBe(
    "## Lunch\n- [ ] Leftovers\n\n## Dinner\n- [x] Leftovers",
  );
});

test("finds the task again after lines moved", () => {
  const md = "new line\n- [ ] One\n- [ ] Two";
  expect(toggleEdit(md, { line: 1, raw: "- [ ] Two" }, true)?.newStr).toBe("- [x] Two");
  expect(toggleEdit(md, { line: 1, raw: "- [ ] Gone" }, true)).toBeNull();
});

test("the whole body when no window is unique", () => {
  const md = "- [ ] A\n- [ ] A";
  expect(toggled(md, { line: 1, raw: "- [ ] A" }, true)).toBe("- [ ] A\n- [x] A");
});
