import { expect, test } from "bun:test";

import { canZoom, groupByPlace, pan, zoom } from "./map-model.ts";

const city = { center: { lat: 51.5, lng: -0.1 }, span: { lat: 0.4, lng: 0.5 } };

test("pages at the same place share a pin", () => {
  const groups = groupByPlace([
    { point: { lat: 51.50088, lng: -0.17744 }, item: "a" },
    { point: { lat: 51.50735, lng: -0.12776 }, item: "b" },
    { point: { lat: 51.500881, lng: -0.177441 }, item: "c" },
  ]);
  expect(groups.map((g) => g.items)).toEqual([["a", "c"], ["b"]]);
});

test("zooming halves or doubles the area about its centre", () => {
  expect(zoom(city, 0.5)).toEqual({ center: city.center, span: { lat: 0.2, lng: 0.25 } });
  expect(zoom(city, 2).span.lat).toBeCloseTo(0.8);
});

test("zoom stops at its limits", () => {
  const close = zoom(city, 1e-6);
  expect(close.span.lat).toBe(0.004);
  expect(canZoom(close, -1)).toBe(false);
  expect(canZoom(close, 1)).toBe(true);
  expect(zoom(city, 1e6).span.lat).toBe(140);
});

test("dragging right and down moves the centre west and north", () => {
  const moved = pan(city, 100, 50, 400, 200);
  expect(moved.center.lng).toBeCloseTo(-0.1 - 0.125);
  expect(moved.center.lat).toBeCloseTo(51.5 + 0.1);
  expect(moved.span).toEqual(city.span);
});
