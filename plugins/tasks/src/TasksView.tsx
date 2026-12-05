// The Tasks page: every checkbox line in the workspace as a table (task, tags, the page it is
// in). Ticking a box edits its note.
import { docPath, PageLink, useDeviceSetting } from "@lydie/plugin-api";
import {
  Button,
  Checkbox,
  Columns2Regular,
  EmptyState,
  ErrorState,
  LoadingState,
  Refresh2Regular,
  SearchField,
  Switch,
  TableRegular,
} from "@lydie/plugin-api/ui";
import { useState } from "react";

import { bySection, useTasks } from "./use-tasks.ts";
import type { Row, Section } from "./use-tasks.ts";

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
  // Cards (one per page) or one table of every task; remembered on this device.
  const [layout, setLayout] = useDeviceSetting<"cards" | "table">("layout", "cards");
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
        <fieldset className="flex items-center rounded-md border-0 bg-gray-950/4 p-0.5">
          <legend className="sr-only">Layout</legend>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Cards"
            tooltip="Cards, one per page"
            aria-pressed={layout === "cards"}
            className={layout === "cards" ? "bg-surface shadow-surface" : "text-gray-500"}
            onPress={() => setLayout("cards")}
          >
            <Columns2Regular aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Table"
            tooltip="One table of every task"
            aria-pressed={layout === "table"}
            className={layout === "table" ? "bg-surface shadow-surface" : "text-gray-500"}
            onPress={() => setLayout("table")}
          >
            <TableRegular aria-hidden />
          </Button>
        </fieldset>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Read all pages again"
          tooltip="Read all pages again"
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
        ) : layout === "cards" ? (
          // Packed into columns, so a short card sits under the one above it, not beside a tall
          // one's empty space.
          <div className="columns-1 gap-3 pt-1 md:columns-2">
            {bySection(shown).map((section) => (
              <SectionCard
                key={section.id}
                section={section}
                taskKey={key}
                isDone={isDone}
                onPress={press}
              />
            ))}
          </div>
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

function Tags({ tags }: { tags: readonly string[] }) {
  if (tags.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {tags.map((t) => (
        <span key={t} className="rounded bg-gray-950/5 px-1.5 py-0.5 text-xs text-gray-700">
          {t}
        </span>
      ))}
    </span>
  );
}

type TaskProps = {
  taskKey: (r: Row) => string;
  isDone: (r: Row) => boolean;
  onPress: (r: Row, value: boolean) => void;
};

const KIND: Record<Section["kind"], string | null> = {
  collection: "Collection",
  folder: "Folder",
  page: null,
};

// A folder or collection: its pages as small headings, each with its newest tasks. A page at the
// top of the workspace is a card of its own, without a heading inside.
function SectionCard({ section, ...props }: { section: Section } & TaskProps) {
  const own = section.kind === "page";
  const first = section.pages[0];
  if (!first) return null;
  const linkId = own ? first.docId : section.id;
  return (
    <section
      aria-label={section.title}
      className="mb-3 flex break-inside-avoid flex-col rounded-xl border border-gray-950/8 bg-surface"
      data-testid="task-card"
    >
      <header className="flex items-baseline gap-2 px-4 pt-3 pb-1">
        <PageLink
          path={docPath(linkId)}
          className="min-w-0 truncate font-medium text-gray-900 underline-offset-2 hover:underline"
        >
          {section.title}
        </PageLink>
        {KIND[section.kind] && (
          <span className="shrink-0 text-xs text-gray-400">{KIND[section.kind]}</span>
        )}
        <span className="grow" />
        <span className="shrink-0 text-xs text-gray-400">{section.count}</span>
      </header>
      <div className="flex flex-col pb-2">
        {section.pages.map((page) => (
          <PageTasks key={page.docId} tasks={page.tasks} heading={!own} {...props} />
        ))}
      </div>
    </section>
  );
}

// How many of a page's tasks show before "Show all".
const PAGE_LIMIT = 5;

function PageTasks({
  tasks,
  heading,
  taskKey,
  isDone,
  onPress,
}: { tasks: readonly Row[]; heading: boolean } & TaskProps) {
  const [all, setAll] = useState(false);
  const first = tasks[0];
  if (!first) return null;
  const shown = all ? tasks : tasks.slice(0, PAGE_LIMIT);
  // Tags the whole page has (its `tags`), once by its name rather than on every task.
  const pageTags = first.allTags.filter((t) => tasks.every((r) => r.allTags.includes(t)));
  return (
    // A page after another gets room above its title, so the two do not run together.
    <div className="flex flex-col px-2 not-first:mt-3">
      {heading && (
        <div className="mx-2 mt-2 mb-1 flex items-center gap-2 border-b border-gray-950/8 pb-1.5">
          <PageLink
            path={docPath(first.docId)}
            className="min-w-0 truncate text-xs font-medium text-gray-500 hover:text-gray-900 hover:underline"
          >
            {first.page}
          </PageLink>
          <Tags tags={pageTags} />
        </div>
      )}
      <ul className="flex flex-col">
        {shown.map((r) => {
          const done = isDone(r);
          const own = r.allTags.filter((t) => !heading || !pageTags.includes(t));
          return (
            <li
              key={taskKey(r)}
              className="flex items-start gap-2.5 rounded-lg px-2 py-1 text-sm hover:bg-gray-950/3"
              data-testid="task-row"
            >
              <Checkbox
                aria-label={`${done ? "Reopen" : "Complete"} “${r.text || "Untitled task"}”`}
                isSelected={done}
                onChange={(value) => onPress(r, value)}
                className={BOX}
              />
              <span
                className={`min-w-0 grow break-words ${done ? "text-gray-400 line-through" : "text-gray-900"}`}
              >
                {r.text || <span className="text-gray-400">Untitled task</span>}
              </span>
              <Tags tags={own} />
            </li>
          );
        })}
      </ul>
      {tasks.length > PAGE_LIMIT && (
        <button
          type="button"
          className="rounded-lg px-2 py-1 text-left text-xs text-gray-500 hover:bg-gray-950/3 hover:text-gray-900"
          onClick={() => setAll(!all)}
        >
          {all ? "Show fewer" : `Show all ${tasks.length}`}
        </button>
      )}
    </div>
  );
}
