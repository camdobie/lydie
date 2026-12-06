import { afterEach, describe, expect, it, mock } from "bun:test";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { addRecentColor, ColorMenu } from "./ColorMenu";

afterEach(() => cleanup());

const colors = [
  { id: "red", label: "Red", text: "#D44C47", background: "#D44C4733" },
  { id: "blue", label: "Blue", text: "#337EA9", background: "#337EA933" },
];

describe("ColorMenu", () => {
  it("keeps recent colours newest first, without repeats, five at most", () => {
    let list = addRecentColor([], { kind: "text", id: "red" });
    list = addRecentColor(list, { kind: "background", id: "red" });
    list = addRecentColor(list, { kind: "text", id: "red" });
    expect(list).toEqual([
      { kind: "text", id: "red" },
      { kind: "background", id: "red" },
    ]);
    expect(addRecentColor(list, null)).toEqual(list);
    for (const id of ["a", "b", "c", "d", "e", "f"])
      list = addRecentColor(list, { kind: "text", id });
    expect(list.map((r) => r.id)).toEqual(["f", "e", "d", "c", "b"]);
  });

  it("shows recent colours and applies one when picked", () => {
    const onBackground = mock((_id: string | null) => {});
    render(
      <ColorMenu
        colors={colors}
        textColor={null}
        backgroundColor={null}
        onTextColor={() => {}}
        onBackgroundColor={onBackground}
        recent={[{ kind: "background", id: "blue" }]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Colour" }));
    expect(screen.getByText("Recently used")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Blue background (recent)" }));
    expect(onBackground).toHaveBeenCalledWith("blue");
  });

  it("has no recent row before anything is picked", () => {
    render(
      <ColorMenu
        colors={colors}
        textColor={null}
        backgroundColor={null}
        onTextColor={() => {}}
        onBackgroundColor={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Colour" }));
    expect(screen.queryByText("Recently used")).toBeNull();
  });
});
