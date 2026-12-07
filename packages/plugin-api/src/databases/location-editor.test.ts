import { describe, expect, it } from "bun:test";

import { placeText } from "./PropertyEditor";

describe("placeText", () => {
  it("saves the place's name then its address", () => {
    expect(
      placeText({ title: "Royal Albert Hall", subtitle: "Kensington Gore, London SW7 2AP" }),
    ).toBe("Royal Albert Hall, Kensington Gore, London SW7 2AP");
    expect(placeText({ title: "London, England", subtitle: "" })).toBe("London, England");
  });
});
