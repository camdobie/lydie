// The Map view's arithmetic: which pages share a place, and moving or zooming the area shown.

export type GeoPoint = { lat: number; lng: number };
export type Area = { center: GeoPoint; span: GeoPoint };

// Spans (degrees of latitude) the map zooms between: a few streets to most of the world.
const MIN_SPAN = 0.004;
const MAX_SPAN = 140;

// Pages at the same place (to about 10 m) share one pin, in the order given.
export function groupByPlace<T>(items: { point: GeoPoint; item: T }[]): {
  point: GeoPoint;
  items: T[];
}[] {
  const groups = new Map<string, { point: GeoPoint; items: T[] }>();
  for (const { point, item } of items) {
    const key = `${point.lat.toFixed(4)},${point.lng.toFixed(4)}`;
    const group = groups.get(key);
    if (group) group.items.push(item);
    else groups.set(key, { point, items: [item] });
  }
  return [...groups.values()];
}

// The area zoomed in (factor < 1) or out (> 1) about its centre, kept between the limits.
export function zoom(area: Area, factor: number): Area {
  const lat = Math.min(Math.max(area.span.lat * factor, MIN_SPAN), MAX_SPAN);
  const ratio = lat / area.span.lat;
  return { center: area.center, span: { lat, lng: Math.min(area.span.lng * ratio, 360) } };
}

// Whether the area can zoom further in (-1) or out (1).
export function canZoom(area: Area, direction: -1 | 1): boolean {
  return direction < 0 ? area.span.lat > MIN_SPAN * 1.01 : area.span.lat < MAX_SPAN * 0.99;
}

// The area after the picture (width × height points) was dragged by dx, dy points: the map
// follows the pointer, so its centre moves the other way.
export function pan(area: Area, dx: number, dy: number, width: number, height: number): Area {
  const lat = Math.min(Math.max(area.center.lat + (dy / height) * area.span.lat, -80), 80);
  let lng = area.center.lng - (dx / width) * area.span.lng;
  if (lng > 180) lng -= 360;
  if (lng < -180) lng += 360;
  return { center: { lat, lng }, span: area.span };
}
