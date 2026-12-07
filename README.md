# Lydie (with a few extras)

This is a personal fork of [Lydie](https://github.com/lydiehq/lydie) (AGPL-3.0), taken from upstream
`319422ed` on 5 December 2026. All credit for the app goes to its authors.

**To install it on your Mac, follow [INSTALL.md](INSTALL.md).**

On top of Lydie, this version adds:

- **Map view** for collections: pages as pins on an Apple map, placed by a Location property. Zoom
  with +/−, drag to move, click a pin to open its page (macOS).
- **Location property**: an address with Apple place suggestions as you type, and a link that opens
  Apple Maps (suggestions on macOS).
- **Text and background colours** in the selection toolbar, with a "Recently used" row.
- **Sidebar**: collapse-all and expand-all buttons.
- **Tasks page**: every checkbox in the folder, grouped by folder or collection, ticked in place.
- **Home**: favorites as cards, and the newest open tasks.
- **Created and Updated** shown in local time; page history from the "Edited …" label.
- `scripts/install-local-mac.sh`: builds the Mac app and installs it in /Applications. Optional:
  make a self-signed code-signing certificate named "Lydie Local Signing" in Keychain Access, so
  macOS asks for the keychain only once per rebuild.

Apple Maps features send what is searched to Apple, as the Maps app does. They need the Mac app.

---

## About Lydie

A writing app that works on a folder of Markdown files, or against a hosted workspace. Web and desktop
(Electron) from one React app.

**Lydie v2 is a ground-up rebuild, in alpha.** Expect rough edges and keep backups of your notes. The
old app (v1) is at the `v1` tag.

![An essay open in Lydie, with the notes that link to it in the panel beside the text](.github/screenshot.png)

## Download

- **Mac** (Apple silicon and Intel): the `.dmg` on the
  [releases page](https://github.com/lydiehq/lydie/releases). The app is not signed by Apple yet,
  so macOS asks you to confirm the first time; the release notes say how.
- **Browser**: [app.lydie.co](https://app.lydie.co), no account needed.

## Community

- **Questions, ideas and your setups**: [GitHub Discussions](https://github.com/lydiehq/lydie/discussions).
  The [roadmap](https://github.com/lydiehq/lydie/discussions/34) is pinned there.
- **Bugs**: [open an issue](https://github.com/lydiehq/lydie/issues).
- **Reddit**: [r/lydie](https://www.reddit.com/r/lydie/).

## Running

Requires [Bun](https://bun.sh) 1.4 or later.

```bash
bun install
bun run dev:web     # http://localhost:3000
bun run check       # lint, format check, typecheck, tests, package boundaries
```

## Layout

- `packages/` libraries: contract, runtime, store, markdown, editor, ui, platform, plugin-api, app, and more
- `plugins/` built-in features, each a plugin that uses only `@lydie/plugin-api`
- `apps/` the web and desktop shells

See `AGENTS.md` for the package map and rules.

## Plugins

Every built-in feature is a plugin on `@lydie/plugin-api`. That is how the app is organised
internally, not yet a way to extend it:

- The plugin API is experimental and may change without notice.
- Third-party plugins cannot be loaded yet.
- Plugins run with the app's full access, with no sandbox or permissions yet. That is why only the
  built-in plugins are loaded.

## Licence

AGPL-3.0 (see `LICENSE`). Packages marked MIT in `AGENTS.md` are MIT, each with its own `LICENSE`.
