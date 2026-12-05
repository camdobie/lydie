// "Edited …" in a page's top bar opens its history, with when it was created at the bottom.
import { afterEach, expect, test } from "bun:test";

import { BackendProvider, HostProvider } from "@lydie/plugin-api";
import type { Backend, HostBridge, LiveState } from "@lydie/plugin-api";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { EditedButton } from "./Edited.tsx";

afterEach(cleanup);

function show(properties: Record<string, unknown>) {
  const state: LiveState<unknown> = {
    data: [
      {
        document: {
          id: "p",
          title: "Tax export",
          parentId: null,
          properties,
          createdAt: "2026-11-28T06:57:29.300Z",
          updatedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
        },
        body: null,
      },
    ],
    isLoading: false,
    error: undefined,
  };
  const live = () => ({ key: "doc.get", getSnapshot: () => state, subscribe: () => () => {} });
  const execute = (id: string) =>
    Promise.resolve(
      id === "doc.listVersions"
        ? {
            versions: [
              {
                id: "v1",
                documentId: "p",
                kind: "auto",
                authors: ["local"],
                restoredFrom: null,
                sizeBytes: 1,
                createdAt: "2026-12-01T10:00:00.000Z",
              },
            ],
          }
        : {},
    );
  const backend = { info: { mode: "local" }, live, execute, ops: {} } as unknown as Backend;
  const host = { app: { backend, historyScope: () => "app" } } as unknown as HostBridge;
  render(
    <BackendProvider backend={backend}>
      <HostProvider host={host}>
        <EditedButton docId="p" tab={null} fallback={null} />
      </HostProvider>
    </BackendProvider>,
  );
}

test("says when the page changed, and opens its history with the created date", async () => {
  show({ created: "2026-06-23" });
  const label = screen.getByTestId("edited");
  expect(label.textContent).toBe("Edited 5m ago");
  fireEvent.click(label);
  await waitFor(() => expect(screen.getByText("Edited by You")).toBeTruthy());
  const created = screen.getByTestId("created").textContent ?? "";
  expect(created.startsWith("Created")).toBe(true);
  expect(created).toContain("2026");
  expect(created).toContain("23");
});
