// "Edited 5 Nov" in a page's top bar, as in Notion: when the page last changed, and a press shows
// its history, with when it was created at the bottom.
import { useQuerySelect } from "@lydie/plugin-api";
import type { DocumentSlotProps } from "@lydie/plugin-api";
import { AriaDialog, Button, DialogTrigger, Popover } from "@lydie/plugin-api/ui";
import { useEffect, useState } from "react";

import { createdLabel, createdOf, editedLabel } from "./format.ts";
import { VersionList } from "./VersionList.tsx";

// "Edited 5m ago" moves on while the page stays open.
function useNow(everyMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}

export function EditedButton({ docId }: DocumentSlotProps) {
  const updatedAt = useQuerySelect(
    "doc.get",
    { id: docId, includeBody: false },
    (s) => s.data[0]?.document.updatedAt ?? null,
  );
  const now = useNow();
  if (!updatedAt) return null;
  return (
    <DialogTrigger>
      <Button
        size="xs"
        variant="ghost"
        className="px-1.5 font-normal whitespace-nowrap text-gray-500"
        data-testid="edited"
      >
        {editedLabel(updatedAt, now)}
      </Button>
      <Popover placement="bottom end" className="w-80">
        <AriaDialog aria-label="Page history" className="outline-none">
          <div className="flex max-h-[min(480px,70vh)] flex-col text-sm">
            <h2 className="px-3 pt-3 pb-1 text-xs font-medium text-gray-500">History</h2>
            <div className="min-h-0 grow overflow-y-auto px-0.5">
              <VersionList id={docId} />
            </div>
            <CreatedLine docId={docId} />
          </div>
        </AriaDialog>
      </Popover>
    </DialogTrigger>
  );
}

// "Created 23 Jun 2026, 9:03 am", under a page's history.
export function CreatedLine({ docId }: { docId: string }) {
  // A string, not the document: the selection is compared by identity on every store read.
  const label = useQuerySelect("doc.get", { id: docId, includeBody: false }, (s) => {
    const doc = s.data[0]?.document;
    if (!doc) return null;
    const date = createdOf(doc);
    if (!date) return null;
    const dateOnly = Object.entries(doc.properties ?? {}).some(
      ([k, v]) =>
        k.toLowerCase() === "created" && typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v),
    );
    return createdLabel(date, !dateOnly);
  });
  if (!label) return null;
  return (
    <p
      className="mt-1 border-t border-gray-950/8 px-3 py-2 text-xs text-gray-500"
      data-testid="created"
    >
      {label}
    </p>
  );
}
