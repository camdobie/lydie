// The right-click menu on a collection's pages (table rows, board cards, calendar events): open
// them, duplicate them, move them to the trash. A view may add items of its own (`extra`), carried
// out by `onExtra`. Several pages (a table's picked rows) get the actions that make sense for many.
import { moveToTrash, useApp, useOps, useTab } from "@lydie/plugin-api";
import {
  ContextMenu,
  Copy2Regular,
  Delete2Regular,
  ExternalLinkRegular,
  LayoutRightRegular,
} from "@lydie/plugin-api/ui";
import type { ContextMenuItem } from "@lydie/plugin-api/ui";
import { useState } from "react";
import type { ReactNode } from "react";

import { useViewContext } from "./context.tsx";

export type MenuRow = { id: string; title: string };

type Options = {
  extra?: readonly ContextMenuItem[];
  onExtra?: (action: string, rows: readonly MenuRow[]) => void;
};

export function useRowMenu({ extra = [], onExtra }: Options = {}): {
  open: (rows: readonly MenuRow[], x: number, y: number) => void;
  element: ReactNode;
} {
  const app = useApp();
  const ops = useOps();
  const tab = useTab();
  const ctx = useViewContext();
  const [menu, setMenu] = useState<{ rows: readonly MenuRow[]; x: number; y: number } | null>(null);

  const rows = menu?.rows ?? [];
  const single = rows.length === 1;
  const items: ContextMenuItem[] = [
    ...(single
      ? ([
          { id: "open", label: "Open", icon: <LayoutRightRegular /> },
          { id: "open-tab", label: "Open in new tab", icon: <ExternalLinkRegular /> },
          { id: "open-split", label: "Open to the right", icon: <LayoutRightRegular /> },
          { type: "separator", id: "s1" },
        ] satisfies ContextMenuItem[])
      : []),
    {
      id: "duplicate",
      label: single ? "Duplicate" : `Duplicate ${rows.length} pages`,
      icon: <Copy2Regular />,
    },
    ...extra,
    { type: "separator", id: "s2" },
    {
      id: "delete",
      label: single ? "Move to trash" : `Move ${rows.length} pages to trash`,
      icon: <Delete2Regular />,
      danger: true,
    },
  ];

  const failed = (what: string) => (error: unknown) =>
    app.notify({
      title: `Could not ${what}`,
      description: error instanceof Error ? error.message : String(error),
      kind: "error",
    });

  const run = (action: string, rows: readonly MenuRow[]) => {
    const [first] = rows;
    if (!first) return;
    const rowIds = rows.map((r) => r.id);
    if (action === "open") ctx.peekRow(first.id);
    else if (action === "open-tab") app.openDoc(first.id, { mode: "tab" });
    else if (action === "open-split") app.openDoc(first.id, { mode: "split" });
    else if (action === "duplicate")
      void ops.database
        .duplicateRows(
          { databaseId: ctx.databaseId, rowIds },
          { label: rows.length === 1 ? "Duplicate page" : "Duplicate pages" },
        )
        .catch(failed(rows.length === 1 ? "duplicate the page" : "duplicate the pages"));
    else if (action === "delete")
      void moveToTrash(app, rows, { scope: tab?.id ?? app.historyScope() });
    else onExtra?.(action, rows);
  };

  return {
    open: (rows, x, y) => rows.length > 0 && setMenu({ rows, x, y }),
    element: (
      <ContextMenu
        label={
          single
            ? `Actions for ${rows[0]?.title || "Untitled"}`
            : `Actions for ${rows.length} pages`
        }
        position={menu ? { x: menu.x, y: menu.y } : null}
        items={items}
        onAction={(action) => {
          if (menu) run(action, menu.rows);
          setMenu(null);
        }}
        onClose={() => setMenu(null)}
      />
    ),
  };
}

// The menu key (or Shift+F10) on a focused page opens the menu below it.
export function isMenuKey(event: { key: string; shiftKey: boolean }): boolean {
  return event.key === "ContextMenu" || (event.shiftKey && event.key === "F10");
}
