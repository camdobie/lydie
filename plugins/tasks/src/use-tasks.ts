// Every task in the workspace, for the Tasks page and the home page's "Recent tasks": each page is
// read once, then again when it changes (what was read is kept for the app's lifetime, so going
// back to a page lists at once), and ticking a box edits its note.
import { useApp, useBackend, useOps, useQuery, useWorkspace } from "@lydie/plugin-api";
import type { AppApi, Backend, TreeEntry } from "@lydie/plugin-api";
import { useEffect, useMemo, useState } from "react";

import { findTasks, pageTags, toggled, toggleEdit, unique } from "./tasks.ts";
import type { Task } from "./tasks.ts";

type PageTasks = { stamp: string; tasks: Task[] };
export type Row = Task & {
  docId: string;
  page: string;
  where: string | null;
  // The card it goes on: the folder or collection the page is in, or the page itself at the top.
  sectionId: string;
  section: string;
  sectionKind: "collection" | "folder" | "page";
  allTags: string[];
  // When this task was first found (ms): the newest are the most recently added.
  seenAt: number;
};

// Pages read at once while scanning.
const PARALLEL = 8;

type Cache = { found: Map<string, PageTasks>; listeners: Set<() => void> };
const caches = new WeakMap<Backend, Cache>();
function cacheOf(backend: Backend): Cache {
  let cache = caches.get(backend);
  if (!cache) {
    cache = { found: new Map(), listeners: new Set() };
    caches.set(backend, cache);
  }
  return cache;
}

async function readTasks(backend: Backend, id: string): Promise<Task[]> {
  const [row] = await backend.query("doc.get", { id, includeBody: true });
  return row?.body ? findTasks(row.body.markdown) : [];
}

// A task, the same whether it is ticked or not, wherever it moves in its page.
export const seenKey = (docId: string, raw: string) =>
  `${docId}\n${raw.replace(/\[[ xX]\]/, "[ ]").trim()}`;

// When each task was first found, per workspace on this device. The first time, a task counts
// as added when its page last changed (the closest the files tell); after that, when it appears.
export function recordSeen(
  seen: Readonly<Record<string, number>>,
  pages: ReadonlyMap<string, { stamp: string; tasks: readonly Task[] }>,
  now: number,
  first: boolean,
): Record<string, number> {
  const next: Record<string, number> = { ...seen };
  for (const [docId, page] of pages) {
    const keep = new Set<string>();
    const base = first ? Date.parse(page.stamp) || now : now;
    for (const task of page.tasks) {
      const key = seenKey(docId, task.raw);
      keep.add(key);
      // Lower in the page counts as later, so a list's last item is its newest.
      next[key] ??= base + task.line;
    }
    for (const key of Object.keys(next))
      if (key.startsWith(`${docId}\n`) && !keep.has(key)) delete next[key];
  }
  return next;
}

const seenStorage = (app: AppApi) => `seen:${app.workspace.workspaceId}`;

export function useTasks() {
  const app = useApp();
  const backend = useBackend();
  const ops = useOps();
  const workspace = useWorkspace();
  const tree = useQuery("doc.tree", { workspaceId: workspace.workspaceId });
  const collections = useQuery("database.list", { workspaceId: workspace.workspaceId });
  const cache = cacheOf(backend);
  const [found, setFound] = useState<ReadonlyMap<string, PageTasks>>(() => new Map(cache.found));
  const [scanning, setScanning] = useState(true);
  // Boxes ticked here, shown at once while the note is written.
  const [pending, setPending] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [failure, setFailure] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [seen, setSeen] = useState<Readonly<Record<string, number>>>(
    () => app.storage.get<Record<string, number>>(seenStorage(app)) ?? {},
  );

  // What another view of the tasks read, here too.
  useEffect(() => {
    const update = () => setFound(new Map(cache.found));
    cache.listeners.add(update);
    return () => {
      cache.listeners.delete(update);
    };
  }, [cache]);

  // Read the pages that are new or changed since they were last read.
  useEffect(() => {
    if (tree.isLoading && tree.data.length === 0) return;
    let cancelled = false;
    const live = tree.data.filter((e) => !e.deletedAt);
    const stale = live.filter((e) => cache.found.get(e.id)?.stamp !== e.updatedAt);
    const ids = new Set(live.map((e) => e.id));
    const run = async () => {
      setScanning(stale.length > 0);
      const results = new Map<string, PageTasks>();
      for (let i = 0; i < stale.length && !cancelled; i += PARALLEL) {
        const batch = stale.slice(i, i + PARALLEL);
        const tasks = await Promise.all(
          batch.map((e) => readTasks(backend, e.id).catch(() => [] as Task[])),
        );
        batch.forEach((e, j) => results.set(e.id, { stamp: e.updatedAt, tasks: tasks[j] ?? [] }));
      }
      if (cancelled) return;
      for (const id of [...cache.found.keys()]) if (!ids.has(id)) cache.found.delete(id);
      for (const [id, page] of results) cache.found.set(id, page);
      if (results.size > 0) {
        const key = seenStorage(app);
        const stored = app.storage.get<Record<string, number>>(key);
        const next = recordSeen(stored ?? {}, results, Date.now(), stored === null);
        app.storage.set(key, next);
        setSeen(next);
      }
      for (const listener of [...cache.listeners]) listener();
      setScanning(false);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [app, backend, cache, tree.data, tree.isLoading, round]);

  const rows = useMemo(() => {
    const byId = new Map<string, TreeEntry>(tree.data.map((e) => [e.id, e]));
    const collectionIds = new Set(collections.data.map((c) => c.id));
    const out: Row[] = [];
    // In the sidebar's order, then down the page.
    for (const entry of tree.data) {
      const page = found.get(entry.id);
      if (!page || page.tasks.length === 0 || entry.deletedAt) continue;
      const parent = entry.parentId ? byId.get(entry.parentId) : undefined;
      const where = parent
        ? `${collectionIds.has(parent.id) ? "Collection" : "In"}: ${parent.title || "Untitled"}`
        : null;
      const own = pageTags(entry.properties as Record<string, unknown>);
      for (const task of page.tasks)
        out.push({
          ...task,
          docId: entry.id,
          page: entry.title || "Untitled",
          where,
          sectionId: parent?.id ?? entry.id,
          section: parent ? parent.title || "Untitled" : entry.title || "Untitled",
          sectionKind: parent ? (collectionIds.has(parent.id) ? "collection" : "folder") : "page",
          allTags: unique([...task.tags, ...own]),
          seenAt: seen[seenKey(entry.id, task.raw)] ?? 0,
        });
    }
    return out;
  }, [tree.data, collections.data, found, seen]);

  const key = (r: Row) => `${r.docId}:${r.line}`;
  const isDone = (r: Row) => pending.get(key(r)) ?? r.done;

  const tick = async (row: Row, value: boolean) => {
    const k = key(row);
    setPending((p) => new Map(p).set(k, value));
    setFailure(null);
    const label = value ? "Complete task" : "Reopen task";
    try {
      const [doc] = await backend.query("doc.get", { id: row.docId, includeBody: true });
      const markdown = doc?.body?.markdown;
      if (markdown === undefined) throw new Error("The page could not be read.");
      const edit = toggleEdit(markdown, row, value);
      if (edit) {
        await ops.doc.updateBody(
          { id: row.docId, edits: [{ type: "replace", ...edit }] },
          { label },
        );
      } else {
        const whole = toggled(markdown, row, value);
        if (whole === null) throw new Error("The task has changed in its page. Showing it again.");
        await ops.doc.updateBody(
          { id: row.docId, markdown: whole, expectedVersion: doc?.body?.version },
          { label },
        );
      }
      const tasks = await readTasks(backend, row.docId);
      cache.found.set(row.docId, { stamp: cache.found.get(row.docId)?.stamp ?? "", tasks });
      for (const listener of [...cache.listeners]) listener();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
      cache.found.delete(row.docId);
      setRound((r) => r + 1);
    } finally {
      setPending((p) => {
        const next = new Map(p);
        next.delete(k);
        return next;
      });
    }
  };

  const refresh = () => {
    cache.found.clear();
    setRound((r) => r + 1);
  };

  const error = tree.error ?? collections.error;
  const loading = (tree.isLoading && tree.data.length === 0) || (scanning && rows.length === 0);
  return { rows, key, isDone, tick, failure, refresh, scanning, loading, error };
}

// The newest open tasks first.
export function recentOpen(rows: readonly Row[], limit: number): Row[] {
  return rows
    .filter((r) => !r.done)
    .toSorted((a, b) => b.seenAt - a.seenAt || b.line - a.line)
    .slice(0, limit);
}

// Tasks by page, each page's newest first, the page with the newest task first.
export function byPage(rows: readonly Row[]): { docId: string; tasks: Row[] }[] {
  const groups = new Map<string, Row[]>();
  for (const r of rows) groups.set(r.docId, [...(groups.get(r.docId) ?? []), r]);
  const newest = (a: Row, b: Row) => b.seenAt - a.seenAt || b.line - a.line;
  return [...groups]
    .map(([docId, tasks]) => ({ docId, tasks: tasks.toSorted(newest) }))
    .toSorted((a, b) => (a.tasks[0] && b.tasks[0] ? newest(a.tasks[0], b.tasks[0]) : 0));
}

export type Section = {
  id: string;
  title: string;
  kind: Row["sectionKind"];
  pages: { docId: string; tasks: Row[] }[];
  count: number;
};

// Pages by the folder or collection they are in (a page at the top is its own section), the
// section and the page with the newest task first.
export function bySection(rows: readonly Row[]): Section[] {
  const sections = new Map<string, Row[]>();
  for (const r of rows) sections.set(r.sectionId, [...(sections.get(r.sectionId) ?? []), r]);
  const newest = (a: { tasks: Row[] }, b: { tasks: Row[] }) => {
    const x = a.tasks[0];
    const y = b.tasks[0];
    return x && y ? y.seenAt - x.seenAt || y.line - x.line : 0;
  };
  return [...sections]
    .map(([id, list]) => {
      const pages = byPage(list);
      const first = list[0]!;
      return { id, title: first.section, kind: first.sectionKind, pages, count: list.length };
    })
    .toSorted((a, b) =>
      newest({ tasks: a.pages[0]?.tasks ?? [] }, { tasks: b.pages[0]?.tasks ?? [] }),
    );
}
