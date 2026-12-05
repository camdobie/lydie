// The Tasks page lists the open tasks of every page, with tags and where they are, and a tick
// is written into the note as an edit of that one line.
import { afterEach, expect, mock, test } from "bun:test";

import { BackendProvider, HostProvider } from "@lydie/plugin-api";
import type { Backend, HostBridge, LiveState } from "@lydie/plugin-api";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { TasksView } from "./TasksView.tsx";

afterEach(cleanup);

const entry = (id: string, title: string, parentId: string | null, properties = {}) => ({
  id,
  title,
  parentId,
  properties,
  updatedAt: "2026-12-05T00:00:00Z",
  deletedAt: null,
});

function show() {
  const bodies: Record<string, string> = {
    db: "",
    gig: "- [ ] Send the setlist #vivid\n- [x] Book the van",
    shop: "# List\n- [ ] Muffins\n- [ ] Muffins",
  };
  const tree = [
    entry("db", "VIVID Gigs", null),
    entry("gig", "Wedding", "db", { tags: ["gigs"] }),
    entry("shop", "Shopping", null),
  ];
  const states: Record<string, LiveState<unknown>> = {
    "doc.tree": { data: tree, isLoading: false, error: undefined },
    "database.list": {
      data: [{ id: "db", title: "VIVID Gigs" }],
      isLoading: false,
      error: undefined,
    },
  };
  const live = (name: string) => ({
    key: name,
    getSnapshot: () => states[name] ?? { data: [], isLoading: false, error: undefined },
    subscribe: () => () => {},
  });
  const query = (name: string, params: { id: string }) =>
    Promise.resolve(
      name === "doc.get"
        ? [
            {
              document: { id: params.id },
              body: { markdown: bodies[params.id] ?? "", version: "1" },
            },
          ]
        : [],
    );
  const execute = mock(
    (id: string, input: { id: string; edits?: { oldStr: string; newStr: string }[] }) => {
      const edit = input.edits?.[0];
      if (id === "doc.updateBody" && edit)
        bodies[input.id] = (bodies[input.id] ?? "").replace(edit.oldStr, edit.newStr);
      return Promise.resolve({});
    },
  );
  const backend = {
    info: { mode: "local", workspaceId: "w" },
    live,
    query,
    execute,
    ops: {},
  } as unknown as Backend;
  // Kept and announced, as the device storage does.
  const stored = new Map<string, unknown>();
  const watchers = new Map<string, Set<() => void>>();
  const storage = {
    get: (k: string) => stored.get(k) ?? null,
    set: (k: string, v: unknown) => {
      stored.set(k, v);
      for (const w of watchers.get(k) ?? []) w();
    },
    subscribe: (k: string, w: () => void) => {
      const set = watchers.get(k) ?? new Set();
      set.add(w);
      watchers.set(k, set);
      return () => set.delete(w);
    },
  };
  const host = {
    app: {
      historyScope: () => "app",
      href: (p: string) => p,
      open: () => {},
      workspace: { workspaceId: "w" },
      storage,
    },
  } as unknown as HostBridge;
  render(
    <BackendProvider backend={backend}>
      <HostProvider host={host}>
        <TasksView />
      </HostProvider>
    </BackendProvider>,
  );
  return { execute, bodies };
}

test("a card per folder or collection, its pages inside with their tasks and tags", async () => {
  show();
  await waitFor(() => expect(screen.getAllByTestId("task-row").length).toBe(3));
  // VIVID Gigs (a collection, with the Wedding page in it) and Shopping (a page at the top).
  expect(screen.getAllByTestId("task-card").length).toBe(2);
  const gigs = screen.getByRole("region", { name: "VIVID Gigs" }).textContent ?? "";
  expect(gigs).toContain("Collection");
  expect(gigs).toContain("Wedding");
  expect(gigs).toContain("Send the setlist");
  expect(gigs).toContain("vivid");
  expect(gigs).toContain("gigs");
  expect(screen.getByRole("region", { name: "Shopping" }).textContent).toContain("Muffins");
  expect(screen.queryByText("Book the van")).toBeNull();
  expect(screen.getByText("3 open")).toBeTruthy();
});

test("the table lists every task on its own row", async () => {
  show();
  await waitFor(() => expect(screen.getAllByTestId("task-row").length).toBe(3));
  fireEvent.click(screen.getByRole("button", { name: "Table" }));
  expect(screen.getByRole("table", { name: "Tasks" })).toBeTruthy();
  expect(screen.queryAllByTestId("task-card").length).toBe(0);
  expect(screen.getAllByTestId("task-row").length).toBe(3);
});

test("show completed adds the done ones", async () => {
  show();
  await waitFor(() => expect(screen.getAllByTestId("task-row").length).toBe(3));
  fireEvent.click(screen.getByRole("switch", { name: "Show completed" }));
  expect(screen.getByText("Book the van")).toBeTruthy();
});

test("ticking a task edits only its line in the note", async () => {
  const { execute, bodies } = show();
  await waitFor(() => expect(screen.getAllByTestId("task-row").length).toBe(3));
  // Newest first in its card: the lower of the two.
  const [lower] = screen.getAllByRole("checkbox", { name: "Complete “Muffins”" });
  if (!lower) throw new Error("no Muffins");
  fireEvent.click(lower);
  await waitFor(() => expect(execute).toHaveBeenCalledTimes(1));
  expect(bodies.shop).toBe("# List\n- [ ] Muffins\n- [x] Muffins");
});
