import { Mark, mergeAttributes } from "@tiptap/core";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    textColor: {
      setTextColor: (color: string) => ReturnType;
      unsetTextColor: () => ReturnType;
    };
  }
}

const HEX = /^#[0-9A-Fa-f]{3,8}$/;

// Coloured text. Markdown has none, so it is saved as `<span style="color: #hex;">` (see
// @lydie/markdown), which Obsidian shows in colour too.
export const TextColor = Mark.create({
  name: "textColor",

  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-text-color") || element.style.color,
        renderHTML: (attributes) => {
          const color = attributes.color as string | null;
          if (!color || !HEX.test(color)) return {};
          return { "data-text-color": color, style: `color: ${color}` };
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-text-color]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },

  addCommands() {
    return {
      setTextColor:
        (color) =>
        ({ commands }) =>
          commands.setMark(this.name, { color }),
      unsetTextColor:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});
