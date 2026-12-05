// The page panel's controls: they render (a selection that built a new object on every read
// once made them render without end), and the star follows the favorites item.
import { afterEach, expect, mock, test } from "bun:test";

import { BackendProvider, HostProvider } from "@lydie/plugin-api";
import type { Backend, DocumentRef, HostBridge, LiveState } from "@lydie/plugin-api";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { SheetActions } from "./SheetActions.tsx";

afterEach(cleanup);

function show(favorites: Set<string>) {
  const state: LiveState<unknown> = {
    data: [{ document: { id: "p", title: "Michael Chandler", parentId: "db" }, body: null }],
    isLoading: false,
    error: undefined,
  };
  const live = () => ({ key: "doc.get", getSnapshot: () => state, subscribe: () => () => {} });
  const backend = { info: { mode: "local" }, live, ops: {} } as unknown as Backend;
  const storage = { get: () => null, set: () => {}, subscribe: () => () => {} };
  const toggle = mock((doc: DocumentRef) => {
    if (favorites.has(doc.id)) favorites.delete(doc.id);
    else favorites.add(doc.id);
  });
  const favorite = {
    pluginId: "document-tree",
    id: "document-tree.toggleFavorite",
    label: (doc: DocumentRef) =>
      favorites.has(doc.id) ? "Remove from favorites" : "Add to favorites",
    run: toggle,
  };
  const menu = [favorite];
  const none: never[] = [];
  const host = {
    app: { storage, historyScope: () => "app", backend },
    // The same list on every read, as the host keeps it.
    contributions: {
      list: (kind: string) => (kind === "documentMenu" ? menu : none),
      subscribe: () => () => {},
    },
  } as unknown as HostBridge;
  const onClose = mock(() => {});
  render(
    <BackendProvider backend={backend}>
      <HostProvider host={host}>
        <SheetActions
          docId="p"
          onFullPage={() => {}}
          onSide={() => {}}
          onTrash={() => {}}
          onClose={onClose}
        />
      </HostProvider>
    </BackendProvider>,
  );
  return { toggle, onClose };
}

test("renders the link, star, menu and close controls", () => {
  const { onClose } = show(new Set());
  for (const name of ["Copy link", "Add to favorites", "Page options", "Close page"]) {
    expect(screen.getByRole("button", { name })).toBeTruthy();
  }
  fireEvent.click(screen.getByRole("button", { name: "Close page" }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("the star shows a favorite and flips it", () => {
  const { toggle } = show(new Set(["p"]));
  const star = screen.getByRole("button", { name: "Remove from favorites" });
  fireEvent.click(star);
  expect(toggle).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Add to favorites" })).toBeTruthy();
});
