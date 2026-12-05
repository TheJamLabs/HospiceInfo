// Data-derived map viewports (user-reported bug: "the initial map loads in
// the middle of the sea" — the old hardcoded NATION_BOUNDS guessed the UK
// extent and could sit over water or off the data). Bounds are computed from
// the shipped datasets so the initial view always frames real points.
// Pure functions over plain arrays — no Leaflet, unit-testable in node.
import type { Catchment, Hospice, Nation, Shop } from './types';

export type NationFilter = 'all' | Nation;

export interface Bounds {
  sw: [number, number];
  ne: [number, number];
}

interface LatLon {
  lat: number;
  lon: number;
}

function boundsOf(points: LatLon[]): Bounds | null {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const p of points) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLon) minLon = p.lon;
    if (p.lon > maxLon) maxLon = p.lon;
  }
  if (!Number.isFinite(minLat)) return null;
  return { sw: [minLat, minLon], ne: [maxLat, maxLon] };
}

// Catchment polygons dominate the extent (they tessellate the nation), with
// hospice points filling gaps where no catchment exists.
function dataPoints(hospices: Hospice[], catchments: Catchment[]): LatLon[] {
  const pts: LatLon[] = [];
  for (const h of hospices) {
    if (h.lat != null && h.lon != null) pts.push({ lat: h.lat, lon: h.lon });
  }
  for (const c of catchments) {
    for (const ring of c.polygons ?? []) {
      for (const p of ring) pts.push({ lat: p.lat, lon: p.lon });
    }
  }
  return pts;
}

// Fallback when a dataset has no usable coordinates: the UK extent, so the
// map still shows land rather than an empty viewport.
const UK_FALLBACK: Bounds = { sw: [49.5, -9.5], ne: [61.5, 2.0] };

export function nationBounds(
  nation: NationFilter,
  hospices: Hospice[],
  catchments: Catchment[]
): Bounds {
  const match = (n: Nation) => nation === 'all' || n === nation;
  const pts = dataPoints(
    hospices.filter((h) => match(h.nation)),
    catchments.filter((c) => match(c.nation))
  );
  return boundsOf(pts) ?? UK_FALLBACK;
}

// Where a selection should frame the map: the catchment polygon when there is
// one, otherwise the hospice point. Returns null when neither exists — the
// caller must then leave the current view alone (never guess).
export function selectionBounds(
  selectedId: string | null,
  catchments: Catchment[],
  hospices: Hospice[]
): Bounds | null {
  if (!selectedId) return null;
  const c = catchments.find((x) => x.hospiceId === selectedId);
  if (c?.polygons?.length) {
    const b = boundsOf(c.polygons.flat());
    if (b) return b;
  }
  const h = hospices.find((x) => x.id === selectedId);
  if (h && h.lat != null && h.lon != null) return { sw: [h.lat, h.lon], ne: [h.lat, h.lon] };
  return null;
}

// Where a search result should frame the map: the matched shop's own point.
// Shop results select their hospice, but the shop is the thing the user
// searched for, so the view centres on the shop, not the hospice centroid.
export function shopBounds(shopId: string | null, shops: Shop[]): Bounds | null {
  if (!shopId) return null;
  const s = shops.find((x) => x.id === shopId);
  if (!s || s.lat == null || s.lon == null) return null;
  return { sw: [s.lat, s.lon], ne: [s.lat, s.lon] };
}