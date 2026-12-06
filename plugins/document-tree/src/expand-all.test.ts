import { describe, expect, test } from "bun:test";

import { parentsToExpand } from "./tree-model";

describe("parentsToExpand", () => {
  test("opens every parent except collections and pages inside them", () => {
    const entries = [
      { id: "work", parentId: null },
      { id: "dash", parentId: "work" },
      { id: "roadmap", parentId: "dash" },
      { id: "feature", parentId: "roadmap" },
      { id: "sub", parentId: "feature" },
      { id: "note", parentId: "dash" },
      { id: "single", parentId: null },
    ];
    expect(parentsToExpand(entries, new Set(["roadmap"])).sort()).toEqual(["dash", "work"]);
  });
});
