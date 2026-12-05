// The Tasks page: every checkbox line in the workspace as a table (task, tags, the page it is
// in). Ticking a box edits its note.
import { docPath, PageLink } from "@lydie/plugin-api";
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
import { useState } from "react";

import { useTasks } from "./use-tasks.ts";
import type { Row } from "./use-tasks.ts";

// The box, outlined so it shows on both themes (the shared one is a faint shadow only), a
// little larger, and darker under the pointer. Ticked boxes keep their filled look.
export const BOX =
  "mt-0.5 cursor-pointer [&>div]:size-[18px] [&>div]:ring-[1.5px] [&>div]:ring-gray-950/40 " +
  "hover:[&>div]:ring-gray-950/70 dark:[&>div]:ring-white/50 dark:hover:[&>div]:ring-white/80 " +
  "data-[selected]:[&>div]:ring-0";

export function TasksView() {
  const { rows, key, isDone, tick, failure, refresh, scanning, loading, error } = useTasks();
  const [showDone, setShowDone] = useState(false);
  const [search, setSearch] = useState("");
  // Tasks completed here stay in the list until the page is left, so a slip is easy to undo.
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());

  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = rows.filter(
    (r) =>
      (showDone || !r.done || kept.has(key(r))) &&
      words.every((w) =>
        `${r.text} ${r.page} ${r.where ?? ""} ${r.allTags.join(" ")}`.toLowerCase().includes(w),
      ),
  );
  const openCount = rows.filter((r) => !r.done).length;
  const press = (r: Row, value: boolean) => {
    if (value) setKept((s) => new Set(s).add(key(r)));
    void tick(r, value);
  };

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
          onPress={refresh}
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
                <th className="w-10 py-1.5" aria-label="Done" />
                <th className="py-1.5 pr-3 font-medium">Task</th>
                <th className="w-[22%] py-1.5 pr-3 font-medium">Tag</th>
                <th className="w-[28%] py-1.5 font-medium">Page</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const done = isDone(r);
                return (
                  <tr
                    key={key(r)}
                    className="border-b border-gray-950/5 align-top hover:bg-gray-950/2"
                    data-testid="task-row"
                  >
                    <td className="py-1.5 pl-1">
                      <Checkbox
                        aria-label={`${done ? "Reopen" : "Complete"} “${r.text || "Untitled task"}”`}
                        isSelected={done}
                        onChange={(value) => press(r, value)}
                        className={BOX}
                      />
                    </td>
                    <td
                      className={`py-1.5 pr-3 break-words ${done ? "text-gray-400 line-through" : "text-gray-900"}`}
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
