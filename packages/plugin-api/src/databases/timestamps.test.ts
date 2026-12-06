import { describe, expect, test } from "bun:test";

import { formatTimestamp, valueText } from "./values";

const updated = { id: "p", name: "Updated", type: "updatedTime", config: {} } as never;

describe("formatTimestamp", () => {
  test("shows a UTC timestamp in local time", () => {
    const iso = "2026-12-06T08:20:00.000Z";
    const t = new Date(iso);
    const hh = String(t.getHours()).padStart(2, "0");
    const mm = String(t.getMinutes()).padStart(2, "0");
    expect(formatTimestamp(iso)).toContain(`${t.getDate()}, ${t.getFullYear()} ${hh}:${mm}`);
  });

  test("Updated cells use local time", () => {
    const iso = "2026-12-06T08:20:00.000Z";
    expect(valueText(updated, iso)).toBe(formatTimestamp(iso));
  });

  test("leaves text that is not a timestamp alone", () => {
    expect(formatTimestamp("soon")).toBe("soon");
  });
});
