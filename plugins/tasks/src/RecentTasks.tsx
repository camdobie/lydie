// The home page's "Recent tasks": the five newest open tasks, to tick off there, and a link to
// all of them.
import { docPath, PageLink } from "@lydie/plugin-api";
import { Checkbox, sidebarSectionTitleClass } from "@lydie/plugin-api/ui";
import { useId, useState } from "react";

import { BOX } from "./TasksView.tsx";
import { recentOpen, useTasks } from "./use-tasks.ts";
import type { Row } from "./use-tasks.ts";

const LIMIT = 5;
export const TASKS_PATH = "/tasks";

export function RecentTasks() {
  const { rows, key, isDone, tick, failure } = useTasks();
  const headingId = useId();
  // Ticked here: kept in place (crossed out) until the page is left, so a slip is easy to undo.
  const [kept, setKept] = useState<readonly Row[]>([]);
  const recent = recentOpen(rows, LIMIT);
  const shown = [...recent, ...kept.filter((k) => !recent.some((r) => key(r) === key(k)))].toSorted(
    (a, b) => b.seenAt - a.seenAt || b.line - a.line,
  );
  if (shown.length === 0) return null;
  const press = (r: Row, value: boolean) => {
    if (value) setKept((list) => [...list, r]);
    else setKept((list) => list.filter((k) => key(k) !== key(r)));
    void tick(r, value);
  };
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1" data-testid="recent-tasks">
      <div className="flex items-center px-3">
        <h2 id={headingId} className={`grow ${sidebarSectionTitleClass}`}>
          Recent tasks
        </h2>
        <PageLink
          path={TASKS_PATH}
          className="text-xs text-gray-500 hover:text-gray-900 hover:underline"
        >
          View all tasks
        </PageLink>
      </div>
      <ul className="flex flex-col">
        {shown.map((r) => {
          const done = kept.some((k) => key(k) === key(r)) ? true : isDone(r);
          return (
            <li
              key={key(r)}
              className="flex min-h-9 items-start gap-2.5 rounded-lg px-3 py-1.5 text-sm hover:bg-gray-950/3"
              data-testid="recent-task"
            >
              <Checkbox
                aria-label={`${done ? "Reopen" : "Complete"} “${r.text || "Untitled task"}”`}
                isSelected={done}
                onChange={(value) => press(r, value)}
                className={BOX}
              />
              <span
                className={`min-w-0 grow break-words ${done ? "text-gray-400 line-through" : "text-gray-900"}`}
              >
                {r.text || <span className="text-gray-400">Untitled task</span>}
              </span>
              <PageLink
                path={docPath(r.docId)}
                className="max-w-[40%] shrink-0 truncate pt-px text-xs text-gray-500 hover:text-gray-900 hover:underline"
              >
                {r.page}
              </PageLink>
            </li>
          );
        })}
      </ul>
      {failure && (
        <p role="alert" className="px-3 text-xs text-red-600">
          Could not change the task: {failure}
        </p>
      )}
    </section>
  );
}
