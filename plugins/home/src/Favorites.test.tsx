// The home page's favorites: the sidebar's list, shared with every plugin, as cards.
import { afterEach, expect, test } from "bun:test";

import { BackendProvider, HostProvider } from "@lydie/plugin-api";
import type { Backend, HostBridge, LiveState } from "@lydie/plugin-api";
import { cleanup, render, screen } from "@testing-library/react";

import { Favorites } from "./Favorites.tsx";

afterEach(cleanup);

function show(shared: Record<string, unknown>) {
  const docs: Record<string, unknown> = {
    a: { id: "a", title: "Gig list", parentId: "m", properties: {}, deletedAt: null },
    m: { id: "m", title: "Music", parentId: null, properties: {}, deletedAt: null },
    t: { id: "t", title: "Old", parentId: null, properties: {}, deletedAt: "2026-01-01" },
  };
  const states = new Map<string, LiveState<unknown>>();
  const live = (_: string, params: { id: string }) => {
    let state = states.get(params.id);
    if (!state) {
      const doc = docs[params.id];
      state = {
        data: doc ? [{ document: doc, body: null }] : [],
        isLoading: false,
        error: undefined,
      };
      states.set(params.id, state);
    }
    const snapshot = state;
    return { key: params.id, getSnapshot: () => snapshot, subscribe: () => () => {} };
  };
  const backend = {
    info: { mode: "local", workspaceId: "w" },
    live,
    ops: {},
  } as unknown as Backend;
  const storage = {
    get: () => null,
    set: () => {},
    shared: { get: (k: string) => shared[k] ?? null, set: () => {}, subscribe: () => () => {} },
  };
  const host = {
    app: {
      storage,
      workspace: { workspaceId: "w" },
      backend,
      historyScope: () => "app",
      href: (p: string) => p,
    },
  } as unknown as HostBridge;
  render(
    <BackendProvider backend={backend}>
      <HostProvider host={host}>
        <Favorites />
      </HostProvider>
    </BackendProvider>,
  );
}

test("shows the favorites as cards, with where each is, leaving out the trashed", () => {
  show({ "favorites:w": ["a", "t"] });
  const section = screen.getByTestId("favorites");
  expect(section.textContent).toContain("Gig list");
  expect(section.textContent).toContain("Music");
  expect(section.textContent).not.toContain("Old");
});

test("nothing at all without favorites", () => {
  show({});
  expect(screen.queryByTestId("favorites")).toBeNull();
});
