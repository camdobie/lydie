import { parseActorRef } from "@lydie/plugin-api";
import type { DocumentVersion } from "@lydie/plugin-api";

// Who an actor ref is, in words. Folder workspaces have one person ("local"); agents are named by
// their app; the file bridge stands for whatever other program changed the file.
export function authorName(ref: string): string {
  const actor = parseActorRef(ref);
  if (actor.type === "agent") {
    return actor.app ? actor.app.charAt(0).toUpperCase() + actor.app.slice(1) : "An agent";
  }
  if (actor.type === "system") return actor.id === "file-bridge" ? "Another program" : "Lydie";
  return "You";
}

export function versionTitle(version: DocumentVersion): string {
  const authors = [...new Set(version.authors.map(authorName))];
  const by = authors.length > 0 ? authors.join(", ") : null;
  switch (version.kind) {
    case "restore":
      return by ? `Restored by ${by}` : "Restored";
    case "before_write":
      return "Earlier version";
    case "external":
      return version.label ?? "Changed outside Lydie";
    default:
      return by ? `Edited by ${by}` : "Edited";
  }
}

export function versionTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const sameDay = date.toDateString() === now.toDateString();
  return new Intl.DateTimeFormat(undefined, {
    ...(sameDay ? {} : { day: "numeric", month: "short" }),
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

// "Edited just now", "Edited 5m ago", "Edited 3h ago", "Edited yesterday", "Edited 5 Nov",
// "Edited 5 Nov 2025": how long ago the page last changed, as Notion's top bar says it.
export function editedLabel(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Edited";
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return "Edited just now";
  if (minutes < 60) return `Edited ${minutes}m ago`;
  if (date.toDateString() === now.toDateString()) return `Edited ${Math.floor(minutes / 60)}h ago`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Edited yesterday";
  return `Edited ${dayLabel(date, now)}`;
}

// "5 Nov", or "5 Nov 2025" in another year.
export function dayLabel(date: Date, now = new Date()): string {
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  }).format(date);
}

// When the page was made: its own `created` property when it has one (a folder's notes keep it
// in their frontmatter, and Lydie only knows when it first saw the file), else Lydie's date.
const CREATED_KEYS = ["created", "date created", "created at", "created_at", "createdat"];

export function createdOf(document: {
  createdAt: string;
  properties?: Record<string, unknown> | null;
}): Date | null {
  const props = document.properties ?? {};
  for (const [key, value] of Object.entries(props)) {
    if (!CREATED_KEYS.includes(key.toLowerCase()) || typeof value !== "string") continue;
    // "2026-07-23 23:24" as local time, like "2026-07-23T23:24".
    const parsed = new Date(/^\d{4}-\d{2}-\d{2} \d/.test(value) ? value.replace(" ", "T") : value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  const own = new Date(document.createdAt);
  return Number.isNaN(own.getTime()) ? null : own;
}

// "Created 23 Jul 2026, 11:24 pm"; a bare date (no time written) without the time.
export function createdLabel(date: Date, withTime = true): string {
  return `Created ${new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(date)}`;
}
