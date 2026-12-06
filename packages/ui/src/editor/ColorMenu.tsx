import { clsx } from "clsx";
import type { ReactNode } from "react";
import { Button as AriaButton, Dialog, DialogTrigger } from "react-aria-components";

import { Button } from "../components/Button";
import { Popover } from "../components/Popover";

export type ColorOption = { id: string; label: string; text: string; background: string };

// A colour picked before, newest first.
export type RecentColor = { kind: "text" | "background"; id: string };

type Props = {
  colors: readonly ColorOption[];
  // Swatch ids; null is the default (no colour).
  textColor: string | null;
  backgroundColor: string | null;
  onTextColor: (id: string | null) => void;
  onBackgroundColor: (id: string | null) => void;
  recent?: readonly RecentColor[];
};

const tile =
  "flex size-7 items-center justify-center rounded-md border text-sm font-medium outline-none " +
  "data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500 data-[hovered]:brightness-95";

// Notion's colour menu: an "A" in the selection toolbar opening recent, text and background
// swatches.
export function ColorMenu({
  colors,
  textColor,
  backgroundColor,
  onTextColor,
  onBackgroundColor,
  recent = [],
}: Props) {
  const text = colors.find((c) => c.id === textColor);
  const background = colors.find((c) => c.id === backgroundColor);
  const recentColors = recent.flatMap((r) => {
    const color = colors.find((c) => c.id === r.id);
    return color ? [{ kind: r.kind, color }] : [];
  });
  return (
    <DialogTrigger>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Colour"
        tooltipOptions={{ placement: "bottom" }}
      >
        <span
          className="flex size-[18px] items-center justify-center rounded-[4px] border border-white/40 text-[12px] leading-none font-semibold"
          style={{ color: text?.text, backgroundColor: background?.background }}
        >
          A
        </span>
      </Button>
      <Popover placement="bottom start">
        <Dialog className="w-[196px] p-3 outline-none" aria-label="Colour">
          {({ close }) => {
            const pick = (kind: "text" | "background", id: string | null) => {
              if (kind === "text") onTextColor(id);
              else onBackgroundColor(id);
              close();
            };
            return (
              <div className="flex flex-col gap-3">
                {recentColors.length > 0 && (
                  <Section title="Recently used">
                    {recentColors.map(({ kind, color }) => (
                      <Swatch
                        key={`${kind}:${color.id}`}
                        kind={kind}
                        color={color}
                        label={`${color.label} ${kind} (recent)`}
                        selected={false}
                        onPress={() => pick(kind, color.id)}
                      />
                    ))}
                  </Section>
                )}
                <Section title="Text colour">
                  <Swatch
                    kind="text"
                    label="Default text"
                    selected={textColor === null}
                    onPress={() => pick("text", null)}
                  />
                  {colors.map((c) => (
                    <Swatch
                      key={c.id}
                      kind="text"
                      color={c}
                      label={`${c.label} text`}
                      selected={textColor === c.id}
                      onPress={() => pick("text", c.id)}
                    />
                  ))}
                </Section>
                <Section title="Background colour">
                  <Swatch
                    kind="background"
                    label="No background"
                    selected={backgroundColor === null}
                    onPress={() => pick("background", null)}
                  />
                  {colors.map((c) => (
                    <Swatch
                      key={c.id}
                      kind="background"
                      color={c}
                      label={`${c.label} background`}
                      selected={backgroundColor === c.id}
                      onPress={() => pick("background", c.id)}
                    />
                  ))}
                </Section>
              </div>
            );
          }}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

// A text swatch is a coloured "A"; a background swatch is filled. No colour is the default.
function Swatch({
  kind,
  color,
  label,
  selected,
  onPress,
}: {
  kind: "text" | "background";
  color?: ColorOption;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <AriaButton
      aria-label={label}
      aria-pressed={selected}
      className={clsx(
        tile,
        selected
          ? "border-2 border-gray-900"
          : kind === "text"
            ? "border-gray-950/15"
            : "border-gray-950/10",
      )}
      style={kind === "text" ? { color: color?.text } : { backgroundColor: color?.background }}
      onPress={onPress}
    >
      {kind === "text" ? "A" : null}
    </AriaButton>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-xs font-medium text-gray-500">{title}</div>
      <div className="grid grid-cols-5 gap-1.5">{children}</div>
    </div>
  );
}

// The recent list after picking `pick` (null clears nothing): newest first, no repeats, five at most.
export function addRecentColor(
  recent: readonly RecentColor[],
  pick: RecentColor | null,
): RecentColor[] {
  if (!pick) return [...recent];
  const rest = recent.filter((r) => r.kind !== pick.kind || r.id !== pick.id);
  return [pick, ...rest].slice(0, 5);
}
