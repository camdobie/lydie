// The favorites, pinned at the top of the home page as cards: what the sidebar's star keeps (it
// shares the list in the storage every plugin reads, `favorites:<workspace>`).
import { DocIcon, docPath, PageLink, useApp, useQuery } from "@lydie/plugin-api";
import { focusRingInsetClass, sidebarSectionTitleClass } from "@lydie/plugin-api/ui";
import { useCallback, useId, useRef, useSyncExternalStore } from "react";

const EMPTY: readonly string[] = [];

function useFavoriteIds(): readonly string[] {
  const app = useApp();
  const shared = app.storage.shared;
  const key = `favorites:${app.workspace.workspaceId}`;
  const cache = useRef<{ json: string; ids: readonly string[] }>({ json: "[]", ids: EMPTY });
  const read = useCallback(() => {
    const value = shared?.get<unknown>(key);
    const ids = Array.isArray(value)
      ? value.filter((id): id is string => typeof id === "string")
      : EMPTY;
    const json = JSON.stringify(ids);
    if (cache.current.json !== json) cache.current = { json, ids };
    return cache.current.ids;
  }, [shared, key]);
  const subscribe = useCallback(
    (listener: () => void) => shared?.subscribe?.(key, listener) ?? (() => {}),
    [shared, key],
  );
  return useSyncExternalStore(subscribe, read, read);
}

export function Favorites() {
  const ids = useFavoriteIds();
  const headingId = useId();
  if (ids.length === 0) return null;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1.5" data-testid="favorites">
      <h2 id={headingId} className={`px-3 ${sidebarSectionTitleClass}`}>
        Favorites
      </h2>
      <ul className="grid grid-cols-2 gap-2 px-1 sm:grid-cols-3">
        {ids.map((id) => (
          <FavoriteCard key={id} id={id} />
        ))}
      </ul>
    </section>
  );
}

function FavoriteCard({ id }: { id: string }) {
  const doc = useQuery("doc.get", { id, includeBody: false }).data[0]?.document;
  const parent = useQuery(
    "doc.get",
    doc?.parentId ? { id: doc.parentId, includeBody: false } : null,
  ).data[0]?.document;
  // In the trash or gone: not shown, as in the sidebar.
  if (!doc || doc.deletedAt) return null;
  return (
    <li>
      <PageLink
        path={docPath(id)}
        title={doc.title}
        className={`${focusRingInsetClass} flex h-full flex-col gap-2 rounded-lg border border-gray-950/8 px-3 py-2.5 text-sm hover:bg-gray-950/3`}
      >
        <span className="flex text-gray-500">
          <DocIcon id={id} properties={doc.properties} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-gray-900">{doc.title || "Untitled"}</span>
          {parent && <span className="truncate text-xs text-gray-500">{parent.title}</span>}
        </span>
      </PageLink>
    </li>
  );
}
