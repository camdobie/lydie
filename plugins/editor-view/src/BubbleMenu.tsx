import { useContributions, useDeviceSetting } from "@lydie/plugin-api";
import {
  activeBackgroundColor,
  activeTextColor,
  blockTypeActions,
  COLOR_SWATCHES,
  getActiveBlockType,
  markActions,
  setBackgroundColor,
  setTextColor,
  useEditorState,
} from "@lydie/plugin-api/editor";
import type { Editor } from "@lydie/plugin-api/editor";
import {
  addRecentColor,
  BoldRegular,
  CodeRegular,
  ColorMenu,
  EditorBubbleToolbar,
  ItalicRegular,
  StrikethroughRegular,
} from "@lydie/plugin-api/ui";
import type { EditorToolbarItem, RecentColor } from "@lydie/plugin-api/ui";
import type { ReactNode } from "react";

const ICONS: Record<string, ReactNode> = {
  bold: <BoldRegular />,
  italic: <ItalicRegular />,
  strike: <StrikethroughRegular />,
  code: <CodeRegular />,
};

type Props = { editor: Editor; docId: string; tabId: string | null };

// The formatting bar over a text selection: marks and block type, then what plugins add.
export function BubbleMenu({ editor, docId, tabId }: Props) {
  const contributions = useContributions("editor");
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      current
        ? {
            marks: Object.fromEntries(markActions.map((a) => [a.id, a.isActive(current)])),
            blockType: getActiveBlockType(current).id,
            textColor: activeTextColor(current),
            backgroundColor: activeBackgroundColor(current),
            // Read here, so the menu follows a change of access.
            editable: current.isEditable,
          }
        : null,
  });
  // The colours last picked on this device, for the menu's "Recently used" row.
  const [recent, setRecent] = useDeviceSetting<RecentColor[]>("recentColors", []);
  if (!state) return null;
  const remember = (kind: RecentColor["kind"], id: string | null) =>
    setRecent(addRecentColor(recent, id ? { kind, id } : null));
  const items: EditorToolbarItem[] = markActions
    .filter((action) => ICONS[action.id])
    .map((action) => ({
      id: action.id,
      label: action.label,
      icon: ICONS[action.id],
      isActive: state.marks[action.id],
      onPress: () => action.run(editor),
    }));
  const readOnly = !state.editable;
  const actions = contributions
    .flatMap((c) =>
      (c.selectionActions ?? []).map((action) => ({ ...action, id: `${c.pluginId}:${action.id}` })),
    )
    .filter((action) => !readOnly || action.readOnly)
    .map((action) => ({
      id: action.id,
      label: action.label,
      icon: action.icon,
      onPress: () => action.run(editor, { docId, tabId }),
    }));
  // Without edit access there is no formatting: only what plugins offer for reading.
  if (readOnly) return actions.length > 0 ? <EditorBubbleToolbar items={actions} /> : null;
  if (actions.length > 0) items.push("separator", ...actions);
  return (
    <EditorBubbleToolbar
      items={items}
      blockTypes={blockTypeActions.map(({ id, label }) => ({ id, label }))}
      activeBlockType={state.blockType}
      onBlockTypeChange={(id) => blockTypeActions.find((a) => a.id === id)?.run(editor)}
      leading={
        <ColorMenu
          colors={COLOR_SWATCHES}
          textColor={state.textColor}
          // A plain ==highlight== has no swatch of its own; it shows as yellow.
          backgroundColor={state.backgroundColor === "default" ? "yellow" : state.backgroundColor}
          onTextColor={(id) => {
            setTextColor(editor, id);
            remember("text", id);
          }}
          onBackgroundColor={(id) => {
            setBackgroundColor(editor, id);
            remember("background", id);
          }}
          recent={recent}
        />
      }
    />
  );
}
