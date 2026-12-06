import { clsx } from "clsx";
import type { ReactNode } from "react";
import { Button as AriaButton, Dialog, DialogTrigger } from "react-aria-components";

import { Button } from "../components/Button";
import { Popover } from "../components/Popover";

export type ColorOption = { id: string; label: string; text: string; background: string };

type Props = {
  colors: readonly ColorOption[];
  // Swatch ids; null is the default (no colour).
  textColor: string | null;
  backgroundColor: string | null;
  onTextColor: (id: string | null) => void;
  onBackgroundColor: (id: string | null) => void;
};

const tile =
  "flex size-7 items-center justify-center rounded-md border text-sm font-medium outline-none " +
  "data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500 data-[hovered]:brightness-95";

// Notion's colour menu: an "A" in the selection toolbar opening text and background swatches.
export function ColorMenu({
  colors,
  textColor,
  backgroundColor,
  onTextColor,
  onBackgroundColor,
}: Props) {
  const text = colors.find((c) => c.id === textColor);
  const background = colors.find((c) => c.id === backgroundColor);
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
          {({ close }) => (
            <div className="flex flex-col gap-3">
              <Section title="Text colour">
                <AriaButton
                  aria-label="Default text"
                  aria-pressed={textColor === null}
                  className={clsx(
                    tile,
                    textColor === null ? "border-gray-900 border-2" : "border-gray-950/15",
                  )}
                  onPress={() => {
                    onTextColor(null);
                    close();
                  }}
                >
                  A
                </AriaButton>
                {colors.map((c) => (
                  <AriaButton
                    key={c.id}
                    aria-label={`${c.label} text`}
                    aria-pressed={textColor === c.id}
                    className={clsx(
                      tile,
                      textColor === c.id ? "border-gray-900 border-2" : "border-gray-950/15",
                    )}
                    style={{ color: c.text }}
                    onPress={() => {
                      onTextColor(c.id);
                      close();
                    }}
                  >
                    A
                  </AriaButton>
                ))}
              </Section>
              <Section title="Background colour">
                <AriaButton
                  aria-label="No background"
                  aria-pressed={backgroundColor === null}
                  className={clsx(
                    tile,
                    backgroundColor === null ? "border-gray-900 border-2" : "border-gray-950/15",
                  )}
                  onPress={() => {
                    onBackgroundColor(null);
                    close();
                  }}
                />
                {colors.map((c) => (
                  <AriaButton
                    key={c.id}
                    aria-label={`${c.label} background`}
                    aria-pressed={backgroundColor === c.id}
                    className={clsx(
                      tile,
                      backgroundColor === c.id ? "border-gray-900 border-2" : "border-gray-950/10",
                    )}
                    style={{ backgroundColor: c.background }}
                    onPress={() => {
                      onBackgroundColor(c.id);
                      close();
                    }}
                  />
                ))}
              </Section>
            </div>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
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
