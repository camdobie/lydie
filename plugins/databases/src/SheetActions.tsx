// The page panel's controls at its top right, as in Notion's side peek: copy a link to the page,
// star it, then a ••• menu with the rest (open it elsewhere, what plugins add to a document's
// menu, copy its path, move it to the trash), and × to close.
import {
  documentMenuLabel,
  DocumentSlots,
  linkStyleOf,
  linkTargetFor,
  markdownHref,
  useApp,
  useContributions,
  useQuerySelect,
} from "@lydie/plugin-api";
import type { AppApi, DocumentRef } from "@lydie/plugin-api";
import {
  Button,
  CloseRegular,
  Delete2Regular,
  FullscreenRegular,
  LayoutRightRegular,
  Link2Regular,
  LinkRegular,
  Menu,
  MenuItem,
  MenuSection,
  MenuSeparator,
  MenuTrigger,
  More1Regular,
  StarFilled,
  StarRegular,
} from "@lydie/plugin-api/ui";
import { useMemo, useState } from "react";

// As the ••• of a page's breadcrumb bar (editor-view's PageMenu).
const CONTROL = "text-gray-950/45 hover:text-gray-700";
// The favorites item the sidebar's tree adds to every document menu.
const FAVORITE = "document-tree:document-tree.toggleFavorite";

const failed = (app: AppApi, what: string) => (error: unknown) =>
  app.notify({
    title: `Could not ${what}`,
    description: error instanceof Error ? error.message : String(error),
    kind: "error",
  });

// A link to the page as the folder writes new links (`[[Plan]]` or `[Plan](Plan.md)`), to paste
// into any note; without folder settings, a wiki link by title.
async function pageLink(app: AppApi, doc: DocumentRef): Promise<string> {
  const style = linkStyleOf(app);
  if (!style) return `[[${doc.title}]]`;
  const target = await linkTargetFor(app.backend, null, doc.id, style.path);
  return style.format === "markdown" ? `[${doc.title}](${markdownHref(target)})` : `[[${target}]]`;
}

// The page's file in the folder, from its top: "Health/Plans/Michael Chandler.md".
async function pagePath(app: AppApi, doc: DocumentRef): Promise<string> {
  return `${await linkTargetFor(app.backend, null, doc.id, "absolute")}.md`;
}

export function SheetActions({
  docId,
  onFullPage,
  onSide,
  onTrash,
  onClose,
}: {
  docId: string;
  onFullPage: () => void;
  onSide: () => void;
  onTrash: () => void;
  onClose: () => void;
}) {
  const app = useApp();
  // Plain values only: the selection is compared by identity on every store read, so an object
  // built here would be "new" each time and render without end.
  const title = useQuerySelect("doc.get", { id: docId }, (s) => s.data[0]?.document.title);
  const parentId = useQuerySelect(
    "doc.get",
    { id: docId },
    (s) => s.data[0]?.document.parentId ?? null,
  );
  const doc = useMemo<DocumentRef | null>(
    () => (title === undefined ? null : { id: docId, title, parentId }),
    [docId, title, parentId],
  );
  const items = useContributions("documentMenu");
  const favorite = items.find((m) => `${m.pluginId}:${m.id}` === FAVORITE);
  // The star follows the label the item gives ("Remove from favorites" while starred); a press
  // flips it at once rather than waiting for the label to be read again.
  const [starred, setStarred] = useState<boolean | null>(null);
  const isStarred =
    starred ?? (doc && favorite ? documentMenuLabel(favorite, doc).startsWith("Remove") : false);
  const others = items.filter(
    (m) => `${m.pluginId}:${m.id}` !== FAVORITE && (!doc || !m.when || m.when(doc)),
  );

  const copy = (what: string, text: Promise<string>) =>
    void text
      .then((value) => navigator.clipboard.writeText(value))
      .then(() => app.notify({ title: `${what} copied` }))
      .catch(failed(app, `copy the ${what.toLowerCase()}`));

  return (
    <>
      {/* What plugins put at the right of a page's top bar ("Edited 5 Nov", comments), as on
          the full page. */}
      <DocumentSlots slot="actions" docId={docId} />
      <Button
        variant="ghost"
        size="icon-xs"
        className={CONTROL}
        aria-label="Copy link"
        isDisabled={!doc}
        onPress={() => doc && copy("Link", pageLink(app, doc))}
      >
        <LinkRegular aria-hidden />
      </Button>
      {favorite && (
        <Button
          variant="ghost"
          size="icon-xs"
          className={isStarred ? "text-yellow-500 hover:text-yellow-600" : CONTROL}
          aria-label={isStarred ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={isStarred}
          isDisabled={!doc}
          onPress={() => {
            if (!doc) return;
            setStarred(!isStarred);
            void Promise.resolve(favorite.run(doc, app)).catch(failed(app, "change favorites"));
          }}
        >
          {isStarred ? <StarFilled aria-hidden /> : <StarRegular aria-hidden />}
        </Button>
      )}
      <MenuTrigger>
        <Button variant="ghost" size="icon-xs" className={CONTROL} aria-label="Page options">
          <More1Regular aria-hidden />
        </Button>
        <Menu placement="bottom end" popoverClassName="min-w-[220px]">
          <MenuSection aria-label="Open">
            <MenuItem id="full" icon={<FullscreenRegular />} onAction={onFullPage}>
              Open as full page
            </MenuItem>
            <MenuItem id="side" icon={<LayoutRightRegular />} onAction={onSide}>
              Open to the side
            </MenuItem>
          </MenuSection>
          <MenuSeparator />
          <MenuSection aria-label="Copy">
            <MenuItem
              id="copy-link"
              icon={<LinkRegular />}
              onAction={() => doc && copy("Link", pageLink(app, doc))}
            >
              Copy link
            </MenuItem>
            <MenuItem
              id="copy-path"
              icon={<Link2Regular />}
              onAction={() => doc && copy("Path", pagePath(app, doc))}
            >
              Copy path
            </MenuItem>
          </MenuSection>
          {doc && others.length > 0 && (
            <>
              <MenuSeparator />
              <MenuSection aria-label="Page actions">
                {others.map((m) => (
                  <MenuItem
                    key={`${m.pluginId}:${m.id}`}
                    id={`${m.pluginId}:${m.id}`}
                    icon={m.icon}
                    danger={m.danger}
                    onAction={() => void m.run(doc, app)}
                  >
                    {documentMenuLabel(m, doc)}
                  </MenuItem>
                ))}
              </MenuSection>
            </>
          )}
          <MenuSeparator />
          <MenuSection aria-label="Delete">
            <MenuItem id="trash" icon={<Delete2Regular />} danger onAction={onTrash}>
              Move to trash
            </MenuItem>
          </MenuSection>
        </Menu>
      </MenuTrigger>
      <Button
        variant="ghost"
        size="icon-xs"
        className={CONTROL}
        aria-label="Close page"
        onPress={onClose}
      >
        <CloseRegular aria-hidden />
      </Button>
    </>
  );
}
