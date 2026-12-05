// Every to-do in the workspace on one page, linked under Home in the sidebar.
import { definePlugin, PageLink, useActiveTab, useShortcut } from "@lydie/plugin-api";
import { ListCheckRegular, sidebarItemStyles, WithTooltip } from "@lydie/plugin-api/ui";

import { RecentTasks, TASKS_PATH } from "./RecentTasks.tsx";
import { TasksView } from "./TasksView.tsx";

export { TASKS_PATH };

// Laid out as Home's (`HomeLink`): current while the Tasks page is open.
function TasksLink() {
  const current = useActiveTab()?.path === TASKS_PATH;
  const hotkeys = useShortcut("tasks.open");
  const button = (
    <PageLink
      path={TASKS_PATH}
      aria-current={current ? "page" : undefined}
      className={sidebarItemStyles({ isCurrent: current, className: "mx-2 gap-1.5 px-1.5" })}
    >
      <ListCheckRegular aria-hidden className="size-4 text-gray-500" />
      Tasks
    </PageLink>
  );
  return hotkeys ? (
    <WithTooltip label="Open tasks" hotkeys={hotkeys} placement="right">
      {button}
    </WithTooltip>
  ) : (
    button
  );
}

export const tasksPlugin = definePlugin({
  id: "tasks",
  name: "Tasks",
  description: "Every checkbox in your pages on one page, to tick off where you are.",
  activate(ctx) {
    ctx.views.register({
      path: TASKS_PATH,
      component: TasksView,
      title: "Tasks",
      icon: <ListCheckRegular />,
    });
    // On the home page, under the favorites: the newest open tasks.
    ctx.home.register({
      id: "tasks.recent",
      placement: "section",
      order: 20,
      component: RecentTasks,
    });
    // Just below Home (2), above the documents (10).
    ctx.sidebar.register({ id: "tasks", order: 3, component: TasksLink });
    ctx.commands.register({
      id: "tasks.open",
      title: "Go to tasks",
      icon: <ListCheckRegular />,
      group: "Navigation",
      keybinding: "G K",
      run: ({ app }) => app.open(TASKS_PATH),
    });
  },
});

export default tasksPlugin;
