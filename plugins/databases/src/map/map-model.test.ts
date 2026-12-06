import { expect, test } from "bun:test";

import { canZoom, groupByPlace, pan, zoom } from "./map-model.ts";

const perth = { center: { lat: -32, lng: 116 }, span: { lat: 0.4, lng: 0.5 } };

test("pages at the same place share a pin", () => {
  const groups = groupByPlace([
    { point: { lat: -31.95117, lng: 115.88903 }, item: "a" },
    { point: { lat: -32.12245, lng: 116.10207 }, item: "b" },
    { point: { lat: -31.951171, lng: 115.889031 }, item: "c" },
  ]);
  expect(groups.map((g) => g.items)).toEqual([["a", "c"], ["b"]]);
});

test("zooming halves or doubles the area about its centre", () => {
  expect(zoom(perth, 0.5)).toEqual({ center: perth.center, span: { lat: 0.2, lng: 0.25 } });
  expect(zoom(perth, 2).span.lat).toBeCloseTo(0.8);
});

test("zoom stops at its limits", () => {
  const close = zoom(perth, 1e-6);
  expect(close.span.lat).toBe(0.004);
  expect(canZoom(close, -1)).toBe(false);
  expect(canZoom(close, 1)).toBe(true);
  expect(zoom(perth, 1e6).span.lat).toBe(140);
});

test("dragging right and down moves the centre west and north", () => {
  const moved = pan(perth, 100, 50, 400, 200);
  expect(moved.center.lng).toBeCloseTo(116 - 0.125);
  expect(moved.center.lat).toBeCloseTo(-32 + 0.1);
  expect(moved.span).toEqual(perth.span);
});
