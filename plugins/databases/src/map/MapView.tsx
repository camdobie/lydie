/* oxlint-disable jsx-a11y/no-static-element-interactions -- the map picture is dragged with the pointer; its pins and buttons are the keyboard's way in */
// The map: pages placed by a Location property on an Apple map (desktop on macOS, `app.places`).
// Addresses are looked up once and kept on this device; the map is a picture Apple draws, redrawn
// when it is zoomed (+/−) or dragged. Click a pin to open its page.
import { useApp } from "@lydie/plugin-api";
import { isEmptyValue, rowValue, useDatabaseView } from "@lydie/plugin-api/databases";
import type { DatabaseProperty, ViewRow } from "@lydie/plugin-api/databases";
import {
  AddRegular,
  Button,
  EmptyState,
  MapPinRegular,
  Skeleton,
  SubtractRegular,
  WithTooltip,
} from "@lydie/plugin-api/ui";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent } from "react";

import { useViewContext } from "../context.tsx";
import { canZoom, groupByPlace, pan, zoom } from "./map-model.ts";
import type { Area, GeoPoint } from "./map-model.ts";

// Pages placed at most (as many as a chart measures).
const ROW_LIMIT = 1000;
// Where addresses were found, kept on this device: address → point, or null when Apple found none.
const PLACES_KEY = "mapPlaces";

type Snapshot = {
  image: string;
  width: number;
  height: number;
  points: { x: number; y: number }[];
  center: GeoPoint;
  span: GeoPoint;
};

export function MapView({ compact = false }: { compact?: boolean }) {
  const ctx = useViewContext();
  const { definition, view, params } = ctx;
  const app = useApp();
  const places = app.places;
  const layout = view.config.layout;
  const property = (definition.properties.find((p) => p.id === layout.mapPropertyId) ??
    definition.properties.find((p) => p.type === "location")) as DatabaseProperty | undefined;

  const result = useDatabaseView(
    property
      ? {
          ...params,
          view: {
            ...params.view,
            config: { ...params.view?.config, groupBy: null, subGroupBy: null },
          },
          window: { offset: 0, limit: ROW_LIMIT },
        }
      : null,
  );

  if (!places) {
    return (
      <EmptyState
        icon={<MapPinRegular />}
        title="Maps are in the Mac app"
        description="The map is drawn by Apple Maps, in Lydie for Mac."
      />
    );
  }
  if (!property) {
    return (
      <EmptyState
        icon={<MapPinRegular />}
        title="No location property"
        description="Add a Location property to place pages on the map."
      />
    );
  }
  return (
    <MapBody
      rows={result.rows}
      loading={result.isLoading}
      property={property}
      height={compact ? 360 : 560}
    />
  );
}

function MapBody({
  rows,
  loading,
  property,
  height,
}: {
  rows: readonly ViewRow[];
  loading: boolean;
  property: DatabaseProperty;
  height: number;
}) {
  const ctx = useViewContext();
  const app = useApp();
  const places = app.places!;
  const [known, setKnown] = useState<Record<string, GeoPoint | null>>(
    () => app.storage.get<Record<string, GeoPoint | null>>(PLACES_KEY) ?? {},
  );

  // Each page's address, as typed.
  const addresses = useMemo(
    () =>
      rows.map((row) => {
        const value = rowValue(property, row);
        return { row, address: isEmptyValue(value) ? "" : String(value).trim() };
      }),
    [rows, property],
  );

  // Addresses not looked up yet, one at a time (Apple limits how fast an app may ask).
  const missing = useMemo(
    () => [...new Set(addresses.map((a) => a.address))].filter((a) => a && !(a in known)),
    [addresses, known],
  );
  const looking = missing.length > 0;
  useEffect(() => {
    const address = missing[0];
    if (!address) return;
    let live = true;
    void places
      .geocode(address)
      .catch(() => null)
      .then((point) => {
        if (!live) return;
        setKnown((k) => {
          const next = { ...k, [address]: point };
          app.storage.set(PLACES_KEY, next);
          return next;
        });
      });
    return () => {
      live = false;
    };
  }, [missing, places, app]);

  const pins = useMemo(
    () =>
      groupByPlace(
        addresses.flatMap(({ row, address }) => {
          const point = address ? known[address] : null;
          return point ? [{ point, item: row }] : [];
        }),
      ),
    [addresses, known],
  );
  const unplaced = addresses.filter(({ address }) => !address || known[address] === null);

  // The picture's width follows the view's.
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setWidth(Math.round(el.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // The area shown: null fits the pins; zooming or dragging sets it.
  const [area, setArea] = useState<Area | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [failed, setFailed] = useState(false);
  // Where the old picture stays, moved, until the new one comes.
  const [held, setHeld] = useState<{ dx: number; dy: number } | null>(null);
  const pinPoints = useMemo(() => pins.map((p) => p.point), [pins]);
  useEffect(() => {
    if (width < 50 || looking) return;
    let live = true;
    const timer = setTimeout(() => {
      setDrawing(true);
      void places
        .snapshot({
          width,
          height,
          scale: Math.min(Math.max(window.devicePixelRatio || 2, 1), 3),
          dark: document.documentElement.classList.contains("dark"),
          pins: pinPoints,
          ...(area ? { center: area.center, span: area.span } : {}),
        })
        .catch(() => null)
        .then((next) => {
          if (!live) return;
          setDrawing(false);
          setHeld(null);
          setFailed(next === null);
          if (next) setSnapshot(next);
        });
    }, 120);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [width, height, pinPoints, area, looking, places]);

  // Dragging: the picture follows the pointer, then the map is redrawn where it was let go.
  const [drag, setDrag] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !snapshot || (e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag) setDrag({ ...drag, dx: e.clientX - drag.x, dy: e.clientY - drag.y });
  };
  const onPointerUp = () => {
    if (!drag || !snapshot) return setDrag(null);
    if (Math.abs(drag.dx) > 2 || Math.abs(drag.dy) > 2) {
      setArea(pan(snapshot, drag.dx, drag.dy, snapshot.width, snapshot.height));
      setHeld({ dx: drag.dx, dy: drag.dy });
      setOpen(null);
    }
    setDrag(null);
  };

  const [open, setOpen] = useState<number | null>(null);
  const current: Area | null = snapshot ? { center: snapshot.center, span: snapshot.span } : null;
  // The pins drawn on the current picture (their order matches `pinPoints` it was drawn with).
  const drawnFor = snapshot && snapshot.points.length === pins.length;
  const moved = drag ?? held;
  const offset = moved ? `translate(${moved.dx}px, ${moved.dy}px)` : undefined;

  return (
    <div className="flex min-h-0 grow flex-col gap-3 px-3 pt-2 pb-4" data-testid="map-view">
      <div
        ref={box}
        className="relative overflow-hidden rounded-lg border border-black/10 bg-gray-100 select-none dark:border-white/10"
        style={{ height, cursor: drag ? "grabbing" : snapshot ? "grab" : undefined }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => setDrag(null)}
      >
        {snapshot ? (
          <div className="absolute inset-0" style={{ transform: offset }}>
            <img
              src={`data:image/jpeg;base64,${snapshot.image}`}
              alt="Map"
              draggable={false}
              className="pointer-events-none absolute top-0 left-0"
              style={{ width: snapshot.width, height: snapshot.height }}
            />
            {drawnFor &&
              pins.map((pin, i) => {
                const at = snapshot.points[i]!;
                if (at.x < -20 || at.y < -20 || at.x > snapshot.width + 20) return null;
                if (at.y > snapshot.height + 40) return null;
                const first = pin.items[0]!;
                const label =
                  pin.items.length === 1
                    ? first.title || "Untitled"
                    : `${pin.items.length} pages: ${pin.items.map((r) => r.title || "Untitled").join(", ")}`;
                return (
                  <div
                    key={`${pin.point.lat},${pin.point.lng}`}
                    className="absolute"
                    style={{ left: at.x, top: at.y, zIndex: open === i ? 20 : 10 }}
                  >
                    <WithTooltip label={label}>
                      <button
                        type="button"
                        aria-label={label}
                        onClick={() =>
                          pin.items.length === 1
                            ? ctx.openRow(first.id)
                            : setOpen(open === i ? null : i)
                        }
                        className="group absolute -translate-x-1/2 -translate-y-full outline-none"
                      >
                        <svg
                          width="26"
                          height="36"
                          viewBox="0 0 26 36"
                          aria-hidden
                          className="drop-shadow"
                        >
                          <path
                            d="M13 35 C13 35 1 21 1 13 A12 12 0 0 1 25 13 C25 21 13 35 13 35 Z"
                            className="fill-red-500 stroke-white group-hover:fill-red-600 group-focus-visible:fill-red-700"
                            strokeWidth="2"
                          />
                          {pin.items.length > 1 ? (
                            <text
                              x="13"
                              y="17.5"
                              textAnchor="middle"
                              className="fill-white text-[11px] font-semibold"
                            >
                              {pin.items.length}
                            </text>
                          ) : (
                            <circle cx="13" cy="13" r="4.5" className="fill-white" />
                          )}
                        </svg>
                      </button>
                    </WithTooltip>
                    {open === i && (
                      <div className="absolute top-2 left-1/2 w-56 -translate-x-1/2 rounded-lg border border-black/10 bg-white p-1 shadow-lg dark:border-white/10 dark:bg-gray-900">
                        {pin.items.map((row) => (
                          <button
                            key={row.id}
                            type="button"
                            onClick={() => ctx.openRow(row.id)}
                            className="block w-full truncate rounded px-2 py-1 text-left text-sm text-gray-800 hover:bg-gray-100 dark:text-gray-100 dark:hover:bg-white/10"
                          >
                            {row.title || "Untitled"}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        ) : failed ? (
          <EmptyState
            className="absolute inset-0"
            icon={<MapPinRegular />}
            title="The map could not be drawn"
            description="Apple Maps needs an internet connection."
          />
        ) : (
          <Skeleton className="absolute inset-0 rounded-none" />
        )}

        <div className="absolute top-2 right-2 flex flex-col overflow-hidden rounded-lg border border-black/10 bg-white/90 shadow-sm backdrop-blur dark:border-white/10 dark:bg-gray-900/90">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Zoom in"
            tooltip="Zoom in"
            isDisabled={!current || !canZoom(current, -1)}
            onPress={() => current && setArea(zoom(current, 0.5))}
            className="rounded-none"
          >
            <AddRegular aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Zoom out"
            tooltip="Zoom out"
            isDisabled={!current || !canZoom(current, 1)}
            onPress={() => current && setArea(zoom(current, 2))}
            className="rounded-none border-t border-black/10 dark:border-white/10"
          >
            <SubtractRegular aria-hidden />
          </Button>
        </div>
        <div className="absolute top-2 left-2 flex items-center gap-2">
          {area && (
            <Button
              variant="secondary"
              size="sm"
              onPress={() => {
                setArea(null);
                setOpen(null);
              }}
            >
              Show all
            </Button>
          )}
          {(loading || looking || drawing) && (
            <span className="rounded-md bg-white/90 px-2 py-1 text-xs text-gray-600 shadow-sm dark:bg-gray-900/90 dark:text-gray-300">
              {looking
                ? `Finding ${missing.length} ${missing.length === 1 ? "place" : "places"}…`
                : "Drawing…"}
            </span>
          )}
        </div>
      </div>

      {!loading && unplaced.length > 0 && (
        <div className="text-sm">
          <div className="mb-1 text-xs font-medium text-gray-500">
            Not on the map ({unplaced.length})
          </div>
          <ul className="flex flex-wrap gap-1.5">
            {unplaced.map(({ row, address }) => (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() => ctx.openRow(row.id)}
                  title={address ? `Apple Maps found no "${address}"` : `No ${property.name}`}
                  className="rounded-md border border-black/10 px-2 py-0.5 text-gray-700 hover:bg-gray-100 dark:border-white/10 dark:text-gray-200 dark:hover:bg-white/10"
                >
                  {row.title || "Untitled"}
                  <span className="ml-1.5 text-xs text-gray-400">
                    {address ? "not found" : `no ${property.name.toLowerCase()}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
