import { describe, expect, it } from "bun:test";

import { placeText } from "./PropertyEditor";

describe("placeText", () => {
  it("saves the place's name then its address", () => {
    expect(
      placeText({ title: "Optus Stadium", subtitle: "333 Victoria Park Drive, Burswood WA 6100" }),
    ).toBe("Optus Stadium, 333 Victoria Park Drive, Burswood WA 6100");
    expect(placeText({ title: "Perth WA, Australia", subtitle: "" })).toBe("Perth WA, Australia");
  });
});
