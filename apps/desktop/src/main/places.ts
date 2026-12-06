// The places addon (native/places.mm): Apple's place suggestions for the Location property, the
// ones the Maps app shows as you type. macOS only; null elsewhere or when the addon was not built.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join, sep } from "node:path";

import type { GeoPoint, MapSnapshot, MapSnapshotOptions, PlaceSuggestion } from "@lydie/platform";

export type PlacesAddon = {
  search(query: string): Promise<PlaceSuggestion[]>;
  geocode(address: string): Promise<GeoPoint | null>;
};

// native/build/<name> beside the app, unpacked from app.asar in a packaged build.
function nativePath(mainDir: string, name: string): string {
  return join(mainDir, "..", "..", "native", "build", name).replace(
    `${sep}app.asar${sep}`,
    `${sep}app.asar.unpacked${sep}`,
  );
}

// The Map view's picture maker (native/map-snapshot.m), or null where there is none.
export function findMapSnapshot(mainDir: string): string | null {
  if (process.platform !== "darwin") return null;
  const path = nativePath(mainDir, "map-snapshot");
  return existsSync(path) ? path : null;
}

// `mainDir`: the main bundle's directory (out/main), as for the trackpad addon.
export function loadPlaces(mainDir: string): PlacesAddon | null {
  if (process.platform !== "darwin") return null;
  const path = nativePath(mainDir, "places.node");
  try {
    return createRequire(import.meta.url)(path) as PlacesAddon;
  } catch (error) {
    console.warn(
      "[lydie] places addon unavailable, no place suggestions:",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

// Apple answers in well under a second; past this the field just shows nothing.
const TIMEOUT_MS = 5000;

export async function searchPlaces(
  addon: PlacesAddon | null,
  query: string,
): Promise<PlaceSuggestion[]> {
  const text = query.trim();
  if (!addon || text.length < 2) return [];
  const timeout = new Promise<PlaceSuggestion[]>((resolve) =>
    setTimeout(() => resolve([]), TIMEOUT_MS),
  );
  return Promise.race([addon.search(text), timeout]);
}

// Where an address is. Answers are kept for this run: the same venue is asked about often.
const geocoded = new Map<string, GeoPoint | null>();

export async function geocodePlace(
  addon: PlacesAddon | null,
  address: string,
): Promise<GeoPoint | null> {
  const text = address.trim();
  if (!addon || text.length < 2) return null;
  if (geocoded.has(text)) return geocoded.get(text)!;
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), TIMEOUT_MS * 2));
  const point = await Promise.race([addon.geocode(text).catch(() => null), timeout]);
  geocoded.set(text, point);
  return point;
}

// Draws a map picture with the helper program; null if it fails or takes too long.
export function snapshotMap(
  helper: string | null,
  options: MapSnapshotOptions,
): Promise<MapSnapshot | null> {
  if (!helper) return Promise.resolve(null);
  return new Promise((resolve) => {
    const child = spawn(helper, [], { stdio: ["pipe", "pipe", "ignore"] });
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => child.kill(), 20_000);
    child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
    child.on("error", () => {
      clearTimeout(timer);
      resolve(null);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) return resolve(null);
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")) as MapSnapshot);
      } catch {
        resolve(null);
      }
    });
    child.stdin.end(JSON.stringify(options));
  });
}
