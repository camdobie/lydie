// The Tasks page: every checkbox line in the workspace as a table (task, tags, the page it is
// in). Each page is read once, then again when it changes; ticking a box edits its note.
import { docPath, PageLink, useBackend, useOps, useQuery, useWorkspace } from "@lydie/plugin-api";
import type { Backend, TreeEntry } from "@lydie/plugin-api";
import {
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  LoadingState,
  Refresh2Regular,
  SearchField,
  Switch,
} from "@lydie/plugin-api/ui";
import { useEffect, useMemo, useRef, useState } from "react";

import { findTasks, pageTags, toggled, toggleEdit, unique } from "./tasks.ts";
import type { Task } from "./tasks.ts";

type PageTasks = { stamp: string; tasks: Task[] };
type Row = Task & { docId: string; page: string; where: string | null; allTags: string[] };

// The box, outlined so it shows on both themes (the shared one is a faint shadow only), a
// little larger, and darker under the pointer. Ticked boxes keep their filled look.
const BOX =
  "mt-0.5 cursor-pointer [&>div]:size-[18px] [&>div]:ring-[1.5px] [&>div]:ring-gray-950/40 " +
  "hover:[&>div]:ring-gray-950/70 dark:[&>div]:ring-white/50 dark:hover:[&>div]:ring-white/80 " +
  "data-[selected]:[&>div]:ring-0";

// Pages read at once while scanning.
const PARALLEL = 8;

async function readTasks(backend: Backend, id: string): Promise<Task[]> {
  const [row] = await backend.query("doc.get", { id, includeBody: true });
  return row?.body ? findTasks(row.body.markdown) : [];
}

export function TasksView() {
  const backend = useBackend();
  const ops = useOps();
  const workspace = useWorkspace();
  const tree = useQuery("doc.tree", { workspaceId: workspace.workspaceId });
  const collections = useQuery("database.list", { workspaceId: workspace.workspaceId });
  const [found, setFound] = useState<ReadonlyMap<string, PageTasks>>(new Map());
  const [scanning, setScanning] = useState(true);
  const [showDone, setShowDone] = useState(false);
  const [search, setSearch] = useState("");
  // Boxes ticked here, shown at once while the note is written.
  const [pending, setPending] = useState<ReadonlyMap<string, boolean>>(new Map());
  // Tasks completed here stay in the list until the page is left, so a slip is easy to undo.
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const [failure, setFailure] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const read = useRef(new Map<string, string>());

  // Read the pages that are new or changed since they were last read.
  useEffect(() => {
    if (tree.isLoading && tree.data.length === 0) return;
    let cancelled = false;
    const live = tree.data.filter((e) => !e.deletedAt);
    const stale = live.filter((e) => read.current.get(e.id) !== e.updatedAt);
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
      for (const [id, page] of results) read.current.set(id, page.stamp);
      setFound((prev) => {
        const next = new Map([...prev].filter(([id]) => ids.has(id)));
        for (const [id, page] of results) next.set(id, page);
        return next;
      });
      setScanning(false);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [backend, tree.data, tree.isLoading, round]);

  const rows = useMemo(() => {
    const byId = new Map<string, TreeEntry>(tree.data.map((e) => [e.id, e]));
    const collectionIds = new Set(collections.data.map((c) => c.id));
    const out: Row[] = [];
    // In the sidebar's order, then down the page.
    for (const entry of tree.data) {
      const page = found.get(entry.id);
      if (!page || page.tasks.length === 0) continue;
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
          allTags: unique([...task.tags, ...own]),
        });
    }
    return out;
  }, [tree.data, collections.data, found]);

  const key = (r: Row) => `${r.docId}:${r.line}`;
  const done = (r: Row) => pending.get(key(r)) ?? r.done;
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = rows.filter(
    (r) =>
      (showDone || !r.done || kept.has(key(r))) &&
      words.every((w) =>
        `${r.text} ${r.page} ${r.where ?? ""} ${r.allTags.join(" ")}`.toLowerCase().includes(w),
      ),
  );
  const openCount = rows.filter((r) => !r.done).length;

  const tick = async (row: Row, value: boolean) => {
    const k = key(row);
    setPending((p) => new Map(p).set(k, value));
    if (value) setKept((s) => new Set(s).add(k));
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
      setFound((prev) => {
        const page = prev.get(row.docId);
        return new Map(prev).set(row.docId, { stamp: page?.stamp ?? "", tasks });
      });
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
      read.current.delete(row.docId);
      setRound((r) => r + 1);
    } finally {
      setPending((p) => {
        const next = new Map(p);
        next.delete(k);
        return next;
      });
    }
  };

  const error = tree.error ?? collections.error;
  const loading = (tree.isLoading && tree.data.length === 0) || (scanning && rows.length === 0);

  return (
    <div
      className="mx-auto flex min-h-0 w-full max-w-[1000px] grow flex-col gap-3 px-6 pt-10"
      data-testid="tasks-view"
    >
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-medium text-gray-900">Tasks</h1>
        <span className="grow text-sm text-gray-500">{loading ? "" : `${openCount} open`}</span>
        <SearchField
          aria-label="Search tasks"
          placeholder="Search"
          size="sm"
          value={search}
          onChange={setSearch}
          className="w-48"
        />
        <Switch isSelected={showDone} onChange={setShowDone}>
          Show completed
        </Switch>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Read all pages again"
          isDisabled={scanning}
          onPress={() => {
            read.current.clear();
            setRound((r) => r + 1);
          }}
        >
          <Refresh2Regular aria-hidden className={scanning ? "animate-spin" : undefined} />
        </Button>
      </div>
      {failure && (
        <p role="alert" className="text-sm text-red-600">
          Could not change the task: {failure}
        </p>
      )}
      <div className="min-h-0 grow overflow-y-auto pb-8">
        {error ? (
          <ErrorState error={error} />
        ) : loading ? (
          <LoadingState />
        ) : shown.length === 0 ? (
          <EmptyState
            title={words.length > 0 ? "No tasks match" : showDone ? "No tasks" : "Nothing to do"}
            description={
              words.length > 0
                ? "Try other words."
                : "Tasks are list items with a checkbox, “- [ ] like this”, in any page."
            }
          />
        ) : (
          <table className="w-full table-fixed border-collapse text-sm" aria-label="Tasks">
            <thead>
              <tr className="border-b border-gray-950/8 text-left text-xs font-medium text-gray-500">
                <th className="w-8 py-1.5" aria-label="Done" />
                <th className="py-1.5 pr-3 font-medium">Task</th>
                <th className="w-[22%] py-1.5 pr-3 font-medium">Tag</th>
                <th className="w-[28%] py-1.5 font-medium">Page</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const isDone = done(r);
                return (
                  <tr
                    key={key(r)}
                    className="border-b border-gray-950/5 align-top hover:bg-gray-950/2"
                    data-testid="task-row"
                  >
                    <td className="py-1.5">
                      <Checkbox
                        aria-label={`${isDone ? "Reopen" : "Complete"} “${r.text || "Untitled task"}”`}
                        isSelected={isDone}
                        onChange={(value) => void tick(r, value)}
                        className={BOX}
                      />
                    </td>
                    <td
                      className={`py-1.5 pr-3 break-words ${isDone ? "text-gray-400 line-through" : "text-gray-900"}`}
                    >
                      {r.text || <span className="text-gray-400">Untitled task</span>}
                    </td>
                    <td className="py-1.5 pr-3">
                      <div className="flex flex-wrap gap-1">
                        {r.allTags.map((t) => (
                          <span
                            key={t}
                            className="rounded bg-gray-950/5 px-1.5 py-0.5 text-xs text-gray-700"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="min-w-0 py-1.5">
                      <PageLink
                        path={docPath(r.docId)}
                        className="block truncate text-gray-900 underline-offset-2 hover:underline"
                      >
                        {r.page}
                      </PageLink>
                      {r.where && <div className="truncate text-xs text-gray-500">{r.where}</div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
