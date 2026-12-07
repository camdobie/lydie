import { describe, expect, test } from "bun:test";

import { mapsUrl, TYPE_LABELS, valueText } from "./values";

describe("Location property", () => {
  test("is labelled Location and reads as its text", () => {
    expect(TYPE_LABELS.location).toBe("Location");
    const property = { id: "p", name: "Venue", type: "location", config: {} } as never;
    expect(valueText(property, "Royal Albert Hall, London")).toBe("Royal Albert Hall, London");
  });

  test("opens the address in Apple Maps", () => {
    const url = mapsUrl(" Royal Albert Hall, London ");
    expect(url.endsWith("?q=Royal%20Albert%20Hall%2C%20London")).toBe(true);
    expect(url.startsWith("maps://") || url.startsWith("https://maps.apple.com/")).toBe(true);
  });
});
