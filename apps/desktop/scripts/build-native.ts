// Builds native/*.mm (trackpad, places) into native/build/*.node (and native/map-snapshot.m into
// native/build/map-snapshot): universal (arm64 + x64) Node-API
// addons, compiled with Xcode's clang (no node-gyp). macOS only; elsewhere it does nothing.
// `--optional` (development) warns instead of failing, so the app starts without swipe gestures.
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const optional = process.argv.includes("--optional");
const desktopDir = resolve(import.meta.dirname, "..");

if (process.platform !== "darwin") process.exit(0);

const headers = (createRequire(import.meta.url)("node-api-headers") as { include_dir: string })
  .include_dir;
const outDir = join(desktopDir, "native", "build");
mkdirSync(outDir, { recursive: true });

// Each addon: its source in native/, the frameworks it links, and what goes without it.
const ADDONS = [
  {
    name: "trackpad",
    frameworks: ["AppKit"],
    without: "starting without two-finger swipe navigation",
  },
  {
    name: "places",
    frameworks: ["Foundation", "MapKit", "CoreLocation"],
    without: "starting without place suggestions and maps for Location properties",
  },
];

let failed = false;
for (const addon of ADDONS) {
  const result = spawnSync(
    "xcrun",
    [
      "clang++",
      "-std=c++20",
      "-fobjc-arc",
      "-O2",
      "-bundle",
      // Node-API symbols resolve against Electron at load time.
      "-undefined",
      "dynamic_lookup",
      "-arch",
      "arm64",
      "-arch",
      "x86_64",
      "-mmacosx-version-min=12.0",
      `-DNODE_GYP_MODULE_NAME=${addon.name}`,
      "-DNAPI_VERSION=8",
      `-I${headers}`,
      ...addon.frameworks.flatMap((f) => ["-framework", f]),
      join(desktopDir, "native", `${addon.name}.mm`),
      "-o",
      join(outDir, `${addon.name}.node`),
    ],
    { stdio: "inherit" },
  );
  if (result.status !== 0) {
    const message = `[desktop] could not build native/${addon.name}.mm (needs Xcode command line tools)`;
    if (!optional) {
      console.error(message);
      failed = true;
    } else console.warn(`${message}; ${addon.without}`);
  }
}
// The Map view's picture maker (native/map-snapshot.m): a program, not an addon, because MapKit's
// snapshot renderer crashes inside Electron's main process.
const helper = spawnSync(
  "xcrun",
  [
    "clang",
    "-fobjc-arc",
    "-O2",
    "-arch",
    "arm64",
    "-arch",
    "x86_64",
    "-mmacosx-version-min=12.0",
    ...["AppKit", "MapKit", "CoreLocation"].flatMap((f) => ["-framework", f]),
    join(desktopDir, "native", "map-snapshot.m"),
    "-o",
    join(outDir, "map-snapshot"),
  ],
  { stdio: "inherit" },
);
if (helper.status !== 0) {
  const message =
    "[desktop] could not build native/map-snapshot.m (needs Xcode command line tools)";
  if (!optional) {
    console.error(message);
    failed = true;
  } else console.warn(`${message}; starting without map pictures in Map views`);
}
if (failed) process.exit(1);
