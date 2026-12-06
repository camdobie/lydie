import { describe, expect, test } from "bun:test";

import { mapsUrl, TYPE_LABELS, valueText } from "./values";

describe("Location property", () => {
  test("is labelled Location and reads as its text", () => {
    expect(TYPE_LABELS.location).toBe("Location");
    const property = { id: "p", name: "Venue", type: "location", config: {} } as never;
    expect(valueText(property, "Optus Stadium, Perth")).toBe("Optus Stadium, Perth");
  });

  test("opens the address in Apple Maps", () => {
    const url = mapsUrl(" Optus Stadium, Perth ");
    expect(url.endsWith("?q=Optus%20Stadium%2C%20Perth")).toBe(true);
    expect(url.startsWith("maps://") || url.startsWith("https://maps.apple.com/")).toBe(true);
  });
});
