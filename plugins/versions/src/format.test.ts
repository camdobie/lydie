import { describe, expect, test } from "bun:test";

import type { DocumentVersion } from "@lydie/plugin-api";

import { authorName, createdOf, dayLabel, editedLabel, versionTitle } from "./format.ts";

const version = (patch: Partial<DocumentVersion>): DocumentVersion => ({
  id: "v1",
  documentId: "01JDOC00000000000000000000",
  kind: "auto",
  authors: [],
  restoredFrom: null,
  sizeBytes: 1,
  createdAt: "2026-11-15T10:00:00.000Z",
  ...patch,
});

describe("version labels", () => {
  test("name who changed the body", () => {
    expect(authorName("local")).toBe("You");
    expect(authorName("agent:claude:a1:local")).toBe("Claude");
    expect(authorName("system:file-bridge")).toBe("Another program");
  });

  test("say what a version is", () => {
    expect(versionTitle(version({ authors: ["local", "agent:claude:a1:local"] }))).toBe(
      "Edited by You, Claude",
    );
    expect(versionTitle(version({ kind: "restore", authors: ["local"] }))).toBe("Restored by You");
    expect(versionTitle(version({ kind: "before_write" }))).toBe("Earlier version");
    expect(versionTitle(version({ kind: "external", label: "First notes (Someone)" }))).toBe(
      "First notes (Someone)",
    );
    expect(versionTitle(version({ kind: "external" }))).toBe("Changed outside Lydie");
  });
});

describe("edited and created", () => {
  const now = new Date(2026, 11, 5, 15, 0);
  test("edited says how long ago", () => {
    expect(editedLabel(new Date(2026, 11, 5, 14, 59, 40).toISOString(), now)).toBe(
      "Edited just now",
    );
    expect(editedLabel(new Date(2026, 11, 5, 14, 55).toISOString(), now)).toBe("Edited 5m ago");
    expect(editedLabel(new Date(2026, 11, 5, 11, 0).toISOString(), now)).toBe("Edited 4h ago");
    expect(editedLabel(new Date(2026, 11, 4, 9, 0).toISOString(), now)).toBe("Edited yesterday");
    expect(editedLabel(new Date(2026, 10, 5, 9, 0).toISOString(), now)).toBe(
      `Edited ${dayLabel(new Date(2026, 10, 5), now)}`,
    );
    expect(editedLabel("nope", now)).toBe("Edited");
  });

  test("created prefers the page's own property", () => {
    const createdAt = "2026-11-28T06:57:29.300Z";
    expect(createdOf({ createdAt, properties: { created: "2026-06-23" } })?.getFullYear()).toBe(
      2026,
    );
    expect(createdOf({ createdAt, properties: { created: "2026-06-23" } })?.getMonth()).toBe(5);
    expect(createdOf({ createdAt, properties: { Created: "2026-07-23 23:24" } })?.getHours()).toBe(
      23,
    );
    expect(createdOf({ createdAt, properties: { created: "soon" } })?.toISOString()).toBe(
      createdAt,
    );
    expect(createdOf({ createdAt, properties: { date: "2026-01-01" } })?.toISOString()).toBe(
      createdAt,
    );
    expect(createdOf({ createdAt: "x", properties: null })).toBeNull();
  });
});
