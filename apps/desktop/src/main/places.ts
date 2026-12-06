// The places addon (native/places.mm): Apple's place suggestions for the Location property, the
// ones the Maps app shows as you type. macOS only; null elsewhere or when the addon was not built.
import { createRequire } from "node:module";
import { join, sep } from "node:path";

import type { PlaceSuggestion } from "@lydie/platform";

export type PlacesAddon = { search(query: string): Promise<PlaceSuggestion[]> };

// `mainDir`: the main bundle's directory (out/main), as for the trackpad addon.
export function loadPlaces(mainDir: string): PlacesAddon | null {
  if (process.platform !== "darwin") return null;
  const path = join(mainDir, "..", "..", "native", "build", "places.node").replace(
    `${sep}app.asar${sep}`,
    `${sep}app.asar.unpacked${sep}`,
  );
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
