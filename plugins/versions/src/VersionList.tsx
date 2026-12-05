// One page's versions: what each said, and putting one back. In the History panel and in the
// popover of the page's "Edited …" label.
import { useApp, useQuerySelect } from "@lydie/plugin-api";
import type { DocumentVersion } from "@lydie/plugin-api";
import {
  Button,
  EmptyState,
  focusRingInsetClass,
  VersionsIllustration,
} from "@lydie/plugin-api/ui";
import { useEffect, useState } from "react";

import { versionTime, versionTitle } from "./format.ts";

type Loaded = { id: string; versions: DocumentVersion[] } | { id: string; error: string };

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export function VersionList({ id }: { id: string }) {
  const app = useApp();
  // Every save moves `updatedAt`, so the list follows the document.
  const updatedAt = useQuerySelect("doc.get", { id }, (s) => s.data[0]?.document.updatedAt ?? null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [open, setOpen] = useState<{ versionId: string; markdown: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    app.backend
      .execute("doc.listVersions", { id, limit: 50 })
      .then(({ versions }) => live && setLoaded({ id, versions }))
      .catch((error: unknown) => live && setLoaded({ id, error: message(error) }));
    return () => {
      live = false;
    };
  }, [app, id, updatedAt]);

  if (!loaded || loaded.id !== id)
    return <p className="px-3 py-2 text-xs text-gray-400">Loading…</p>;
  if ("error" in loaded) {
    return <EmptyState title="No version history" description={loaded.error} />;
  }
  if (loaded.versions.length === 0) {
    return (
      <EmptyState
        title="No versions yet"
        illustration={<VersionsIllustration size="sm" />}
        description="A version is kept when this document changes."
      />
    );
  }

  const show = (version: DocumentVersion) => {
    if (open?.versionId === version.id) {
      setOpen(null);
      return;
    }
    setOpen({ versionId: version.id, markdown: null });
    app.backend
      .execute("doc.getVersion", { id, versionId: version.id })
      .then(({ markdown }) =>
        setOpen((now) =>
          now?.versionId === version.id ? { versionId: version.id, markdown } : now,
        ),
      )
      .catch((error: unknown) => {
        setOpen(null);
        app.notify({
          title: "Could not open the version",
          description: message(error),
          kind: "error",
        });
      });
  };

  const restore = async (version: DocumentVersion) => {
    const ok = await app.confirm({
      message: "Restore this version?",
      detail: "The document will read as it did then. What it says now is kept as a version.",
      confirmLabel: "Restore",
    });
    if (!ok) return;
    setBusy(true);
    try {
      await app.backend.ops.doc.restoreVersion(
        { id, versionId: version.id },
        { scope: app.historyScope(), label: "Restore version" },
      );
      setOpen(null);
      app.notify({ title: "Version restored", kind: "success" });
    } catch (error) {
      app.notify({ title: "Could not restore", description: message(error), kind: "error" });
    }
    setBusy(false);
  };

  return (
    <ul aria-label="Versions" className="flex flex-col gap-0.5 p-1" data-testid="versions-panel">
      {loaded.versions.map((version) => {
        const expanded = open?.versionId === version.id;
        return (
          <li key={version.id} data-testid="version">
            <button
              type="button"
              aria-expanded={expanded}
              className={`${focusRingInsetClass} flex w-full flex-col items-start rounded-lg px-2 py-1 text-left text-gray-600 hover:bg-gray-950/3 aria-expanded:bg-gray-950/5`}
              onClick={() => show(version)}
            >
              <span className="w-full truncate text-sm font-medium">{versionTitle(version)}</span>
              <span className="text-xs text-gray-500">{versionTime(version.createdAt)}</span>
            </button>
            {expanded && (
              <div className="flex flex-col gap-2 px-2 pb-2">
                <pre className="max-h-64 overflow-auto rounded-md bg-gray-950/5 p-2 text-xs whitespace-pre-wrap">
                  {open.markdown ?? "Loading…"}
                </pre>
                <div>
                  <Button
                    size="xs"
                    variant="secondary"
                    isDisabled={busy || open.markdown === null}
                    onPress={() => void restore(version)}
                  >
                    Restore this version
                  </Button>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
