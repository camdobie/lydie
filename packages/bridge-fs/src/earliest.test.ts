import { expect, test } from "bun:test";

import { earliest } from "./bridge.ts";

test("a document is as old as its file, when the disk says so", () => {
  const seen = "2026-11-28T06:57:29.300Z";
  const made = Date.parse("2026-06-23T01:03:22.000Z");
  expect(earliest(seen, made)).toBe("2026-06-23T01:03:22.000Z");
  // A file made after Lydie's date (copied, downloaded again) keeps the earlier date.
  expect(earliest(seen, Date.parse("2026-12-01T00:00:00.000Z"))).toBe(seen);
  expect(earliest(seen, undefined)).toBe(seen);
  expect(earliest(seen, 0)).toBe(seen);
});
