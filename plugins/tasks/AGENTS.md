# AGENTS.md - @lydie/plugin-tasks

Built-in plugin: every to-do in the workspace on one page.

Licence: AGPL-3.0-only.

## May depend on

`@lydie/plugin-api` only (plus `react`, `react/jsx-runtime` and files inside this plugin).
`client/scripts/check-boundaries.ts` is authoritative and runs in CI.

## Rules

- Data only through the plugin API (`useQuery`, `backend.query`, `backend.ops`); no SQL, no filesystem.
- Ticking a task edits the line in its note (`doc.updateBody`), so it undoes like any edit.
- Select elements in tests by role, label or test id, never by styling classes.

## What it does

A "Tasks" entry under Home opens `/tasks`: a table of the checkbox lines (`- [ ]`, `- [x]`)
found in every page, with the task, its tags (the line's `#tags` and the page's `tags`
property) and the page it is in (with its collection or folder). Open tasks only, unless
"Show completed" is on. Pages are read once and read again when they change.
