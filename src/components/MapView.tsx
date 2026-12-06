import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polygon,
  Tooltip,
  useMap,
  useMapEvent,
  Marker,
  Popup,
} from 'react-leaflet';
import L from 'leaflet';
import Legend from './Legend';
import type { Hospice, Practice, Catchment, Shop } from '../lib/types';
import type { NationFilter } from './HospicePanel';
import { nationBounds, selectionBounds, shopBounds, type Bounds } from '../lib/mapBounds';
import { feedbackMailto, type FeedbackPoint } from '../lib/feedback';

interface Props {
  hospices: Hospice[];
  practices: Practice[];
  catchments: Catchment[];
  shops: Shop[];
  showShops: boolean;
  showGps: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  nation: NationFilter;
  // Set when the user picked a shop from the search results; the map frames
  // the shop's own point, not the hospice it belongs to.
  focusShopId?: string | null;
  // ux-review S2: the children's mode flag, used only for the map's
  // accessible label (the datasets are already kind-filtered by App).
  childrenMode?: boolean;
}

// The "Disagree with this data?" link on map points (pm 4.3: mailto only,
// prefilled with the point's identifying details).
function DisagreeLink({ point }: { point: FeedbackPoint }) {
  return (
    <a href={feedbackMailto(point)} className="small text-decoration-none d-block mt-1">
      Disagree with this data?
    </a>
  );
}

// Refits the viewport when the nation filter changes (and on mount). Bounds
// are derived from the data (src/lib/mapBounds.ts) — the old hardcoded
// per-nation guesses could centre the initial view over the sea.
function FitToNation({ nation, hospices, catchments }: {
  nation: NationFilter;
  hospices: Hospice[];
  catchments: Catchment[];
}) {
  const map = useMap();
  useEffect(() => {
    const { sw, ne } = nationBounds(nation, hospices, catchments);
    map.fitBounds(L.latLngBounds(sw, ne), { padding: [10, 10] });
  }, [nation, map, hospices, catchments]);
  return null;
}

// C7/W4 (D4, R1/RA4): keeps the Leaflet view aligned with the map's
// container — a ResizeObserver on the container element drives
// invalidateSize(), covering the true triggers: window resize/rotation,
// the 4-line mobile header compression, and Start here card / sheet
// open-close (overlays themselves do not change the container's flex
// size — RA4). Script-only, browser-native ResizeObserver, existing
// Leaflet invalidateSize() API; no new dependency.
function ContainerResizeInvalidator() {
  const map = useMap();
  useEffect(() => {
    const el = map.getContainer();
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);
  return null;
}

// Fits the map to the selected catchment/hospice, or to the focused shop,
// when either changes. Bounds come from src/lib/mapBounds.ts; when neither
// yields bounds the view is left alone (never guess).
function FitToSelection({ selectedId, focusShopId, catchments, hospices, shops }: {
  selectedId: string | null;
  focusShopId?: string | null;
  catchments: Catchment[];
  hospices: Hospice[];
  shops: Shop[];
}) {
  const map = useMap();
  const target = useMemo(() => {
    // A shop search result wins: frame the shop the user actually picked.
    const toBounds = (b: Bounds | null) => (b ? L.latLngBounds(b.sw, b.ne) : null);
    return toBounds(shopBounds(focusShopId ?? null, shops)) ?? toBounds(selectionBounds(selectedId, catchments, hospices));
  }, [selectedId, focusShopId, catchments, hospices, shops]);

  useEffect(() => {
    if (target) map.fitBounds(target, { padding: [40, 40] });
  }, [target, map]);

  return null;
}

function HospiceMarker({ hospice, icon, opacity, onSelect }: {
  hospice: Hospice;
  icon: L.DivIcon | undefined;
  opacity: number;
  onSelect: (id: string | null) => void;
}) {
  const markerRef = useRef<L.Marker>(null);
  useEffect(() => {
    const el = markerRef.current?.getElement();
    if (el) el.style.opacity = String(opacity);
  }, [opacity]);
  if (hospice.lat == null || hospice.lon == null) return null;
  return (
    <Marker ref={markerRef} position={[hospice.lat, hospice.lon]} icon={icon} eventHandlers={{ click: () => onSelect(hospice.id) }}>
      <Popup>
        <div style={{ minWidth: 180 }}>
          <strong>{hospice.name}</strong>
          <br />
          {hospice.town} · {hospice.postcode}
          <br />
          <span className="text-muted small">
            {hospice.curated ? 'curated' : ''}
          </span>
          <DisagreeLink point={{ id: hospice.id, name: hospice.name, postcode: hospice.postcode, hospiceName: null }} />
        </div>
      </Popup>
    </Marker>
  );
}

function ShopMarker({ shop, icon, hospiceName, opacity, onSelect }: {
  shop: Shop;
  icon: L.DivIcon | undefined;
  hospiceName: string | null;
  opacity: number;
  onSelect: (id: string | null) => void;
}) {
  const markerRef = useRef<L.Marker>(null);
  useEffect(() => {
    const el = markerRef.current?.getElement();
    if (el) el.style.opacity = String(opacity);
  }, [opacity]);
  return (
    <Marker ref={markerRef} position={[shop.lat, shop.lon]} icon={icon} eventHandlers={{ click: () => onSelect(shop.hospiceId) }}>
      <Tooltip>
        <strong>{shop.name}</strong>
        <br />
        {shop.address}{shop.postcode ? ` · ${shop.postcode}` : ''}
        {hospiceName ? (
          <>
            <br />
            <span className="text-muted">→ {hospiceName}</span>
          </>
        ) : null}
        <DisagreeLink
          point={{ id: shop.id, name: shop.name, postcode: shop.postcode, hospiceName }}
        />
      </Tooltip>
    </Marker>
  );
}

// Practice-layer LOD (ADR-0010 P2): below ZOOM_LOD the ~10k practices are
// aggregated into 0.5-deg grid buckets (one marker per bucket, white count
// on blue) so the canvas renderer draws a few hundred dots instead of ten
// thousand; clicking a bucket flies down to ZOOM_LOD. No simplification or
// subsampling — every practice is present at full zoom.
const GRID = 0.5;
const ZOOM_LOD = 11;

function PracticeLayer({ practices, hospiceById, selectedId, onSelect, nation }: {
  practices: Practice[];
  hospiceById: Map<string, Hospice>;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  nation: NationFilter;
}) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvent('zoomend', () => setZoom(map.getZoom()));
  const nationDim = (n: string) => nation !== 'all' && n !== nation;
  const buckets = useMemo(() => {
    const m = new Map<string, { count: number; latSum: number; lonSum: number }>();
    for (const p of practices) {
      const key = `${Math.floor((p.lon as number) / GRID)}:${Math.floor((p.lat as number) / GRID)}`;
      const b = m.get(key) ?? { count: 0, latSum: 0, lonSum: 0 };
      b.count += 1;
      b.latSum += p.lat as number;
      b.lonSum += p.lon as number;
      m.set(key, b);
    }
    return m;
  }, [practices]);
  const bucketItems = useMemo(
    () =>
      [...buckets.entries()].map(([key, b]) => ({
        key,
        count: b.count,
        lat: b.latSum / b.count,
        lon: b.lonSum / b.count,
      })),
    [buckets]
  );
  const bucketIcons = useMemo(() => {
    const m = new Map<string, L.DivIcon>();
    for (const b of bucketItems) {
      m.set(
        b.key,
        L.divIcon({
          className: '',
          html: `<div style="width:20px;height:20px;line-height:16px;background:var(--hf-gp-fill);color:#fff;border:2px solid #fff;border-radius:50%;text-align:center;font-size:11px;font-weight:600;box-shadow:0 1px 4px rgba(0,0,0,.4)">${b.count}</div>`,
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        })
      );
    }
    return m;
  }, [bucketItems]);
  if (zoom < ZOOM_LOD) {
    return (
      <>
        {bucketItems.map((b) => (
          <Marker
            key={b.key}
            position={[b.lat, b.lon]}
            icon={bucketIcons.get(b.key)}
            eventHandlers={{ click: () => map.flyTo([b.lat, b.lon], ZOOM_LOD) }}
          />
        ))}
      </>
    );
  }
  return (
    <>
      {/* GP practices — all placed practices are shipped; no downsampling.
          pm 3.2/W6: the per-practice hover Tooltip is removed (10k tooltip
          elements on the canvas layer were the dominant DOM cost); catchment
          and shop tooltips remain. The Disagree link is still reachable on
          every point that keeps a popup/tooltip. */}
      {practices.map((p) => {
        const hosp = p.hospiceId ? hospiceById.get(p.hospiceId) ?? null : null;
        const dim = selectedId !== null && p.hospiceId !== selectedId;
        const dimmedNation = nationDim(p.nation);
        return (
          <CircleMarker
            key={p.id}
            center={[p.lat as number, p.lon as number]}
            // pm 2.3: larger radius as the touch-target mitigation;
            // W2/ADR-0026 mutes the GP layer (4 / 6 selected — smaller than
            // the 12–16px hospice markers).
            radius={selectedId === p.hospiceId ? 6 : 4}
            pathOptions={{
              color: '#ffffff',
              weight: 1,
              fillColor: hosp?.color ?? '#999',
              fillOpacity: dimmedNation ? 0.15 : dim ? 0.12 : 0.55,
            }}
            eventHandlers={{ click: () => (p.hospiceId ? onSelect(p.hospiceId) : undefined) }}
          />
        );
      })}
    </>
  );
}

export default function MapView({ hospices, practices, catchments, shops, showShops, showGps, selectedId, onSelect, nation, focusShopId, childrenMode }: Props) {
  const visiblePractices = useMemo(
    () => (showGps ? practices.filter((p) => p.lat != null && p.lon != null) : []),
    [practices, showGps]
  );
  const visibleHospices = useMemo(
    () => hospices.filter((h) => h.lat != null && h.lon != null),
    [hospices]
  );
  const hospiceById = useMemo(() => {
    const m = new Map<string, Hospice>();
    for (const h of hospices) m.set(h.id, h);
    return m;
  }, [hospices]);
  const visibleShops = useMemo(() => (showShops ? shops : []), [shops, showShops]);
  const nationDim = (n: string) => nation !== 'all' && n !== nation;

  // ux-review N1: the legend is modal-only; the map carries a compact colour
  // key that expands the full legend card in place (CSS :has() does the
  // show/hide — no extra state beyond the toggle).
  const [legendOpen, setLegendOpen] = useState(false);
  // ux-review S2: an accessible label for the map region. react-leaflet's
  // MapContainer spreads only className/id/style onto its div (MapOptions has
  // no aria keys), so the label goes on the wrapper element instead.
  const mapLabel = useMemo(() => {
    const parts = ['Map of UK hospice catchments'];
    if (nation !== 'all') {
      const nationName =
        nation === 'en' ? 'England' : nation === 'sc' ? 'Scotland' : nation === 'wales' ? 'Wales' : 'Northern Ireland';
      parts.push(`filtered to ${nationName}`);
    }
    if (childrenMode) parts.push('children’s hospices');
    if (selectedId) {
      const sel = hospices.find((h) => h.id === selectedId);
      if (sel) parts.push(`${sel.name} selected`);
    }
    return parts.join(', ');
  }, [nation, childrenMode, selectedId, hospices]);

  // Initial centre derived from the data (was a hardcoded [55.0, -3.5], which
  // sits over the Solway Firth — the user-reported "loads in the middle of
  // the sea"). MapContainer only reads this at mount; FitToNation then fits
  // the full nation extent once the map is live.
  const initialCenter = useMemo(() => {
    const { sw, ne } = nationBounds('all', hospices, catchments);
    return [(sw[0] + ne[0]) / 2, (sw[1] + ne[1]) / 2] as [number, number];
  }, [hospices, catchments]);

  // Shared divIcons, one per colour (created once, not per render); per-marker
  // opacity is applied to the marker element itself so the icons stay pristine.
  const hospiceIcons = useMemo(() => {
    const m = new Map<string, L.DivIcon>();
    for (const h of visibleHospices) {
      if (!m.has(h.color)) {
        m.set(
          h.color,
          L.divIcon({
            className: 'hospice-marker-wrap',
            html: `<span class="hospice-marker" style="background:${h.color}"></span>`,
            iconSize: [16, 16],
            iconAnchor: [8, 8],
          })
        );
      }
    }
    return m;
  }, [visibleHospices]);
  const shopIcons = useMemo(() => {
    const m = new Map<string, L.DivIcon>();
    for (const s of visibleShops) {
      const c = hospiceById.get(s.hospiceId)?.color ?? '#666';
      if (!m.has(c)) {
        m.set(
          c,
          L.divIcon({
            className: 'shop-marker-wrap',
            html: `<span class="shop-marker" style="background:${c}"></span>`,
            iconSize: [10, 10],
            iconAnchor: [5, 5],
          })
        );
      }
    }
    return m;
  }, [visibleShops, hospiceById]);

  return (
    <div className="app-map-wrap" role="region" aria-label={mapLabel}>
      {/* ux-review N1: compact colour key (desktop chip / mobile caption);
          expands the full legend card in place on desktop. */}
      <div className="legend-key">
        <span className="legend-swatch" aria-hidden="true" />
        <span>Each colour is a hospice catchment area</span>
        <button
          type="button"
          className="btn btn-link btn-sm p-0 ms-1 hf-link"
          aria-expanded={legendOpen}
          onClick={() => setLegendOpen((v) => !v)}
        >
          {legendOpen ? 'Hide legend' : 'Show legend'}
        </button>
      </div>
      <div className="legend-card" hidden={!legendOpen}>
        <Legend hospices={hospices} />
      </div>
      <MapContainer
      // pm 2.1: canvas renderer — the ~9.5k practice markers would make the SVG
      // renderer unusable (it draws every CircleMarker as a DOM node).
      preferCanvas={true}
      // pm 2.2: start from the data-derived centre; FitToNation immediately
      // fitBounds() to the nation extent on mount, so the map is never seen
      // panning from a data-derived corner.
      center={initialCenter}
      zoom={6}
      className="app-map-canvas"
      zoomControl={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitToNation nation={nation} hospices={hospices} catchments={catchments} />
      <FitToSelection
        selectedId={selectedId}
        focusShopId={focusShopId}
        catchments={catchments}
        hospices={hospices}
        shops={shops}
      />
      <ContainerResizeInvalidator />

      {/* catchment areas (Voronoi-derived; adjacent areas share an edge) */}
      {catchments.map((c) => {
        const rings = c.polygons ?? [];
        if (!rings.length) return null;
        const hospColor = hospiceById.get(c.hospiceId)?.color ?? '#666';
        const dim = selectedId !== null && selectedId !== c.hospiceId;
        const dimmedNation = nationDim(c.nation);
        return (
          <Fragment key={c.hospiceId}>
            {rings.map((ring, i) => (
              <Polygon
                key={`${c.hospiceId}-r${i}`}
                positions={ring.map((p) => [p.lat, p.lon] as [number, number])}
                pathOptions={{
                  color: hospColor,
                  weight: selectedId === c.hospiceId ? 3 : 1.5,
                  opacity: dimmedNation ? 0.15 : dim ? 0.15 : 0.7,
                  fillColor: hospColor,
                  fillOpacity: dimmedNation ? 0.02 : dim ? 0.02 : selectedId === c.hospiceId ? 0.16 : 0.07,
                }}
                eventHandlers={{ click: () => onSelect(c.hospiceId) }}
              >
                {i === 0 && (
                  <Tooltip sticky>
                    {c.name} — {c.practiceCount} GP practice{c.practiceCount === 1 ? '' : 's'}
                  </Tooltip>
                )}
              </Polygon>
            ))}
          </Fragment>
        );
      })}

      {/* GP practices — rendered through the grid-bucket LOD layer (W5) */}
      <PracticeLayer
        practices={visiblePractices}
        hospiceById={hospiceById}
        selectedId={selectedId}
        onSelect={onSelect}
        nation={nation}
      />

      {/* charity shops — pm 3.1: always drawn in their assigned hospice's
          colour; the outsideCatchment flag stays in the data and types
          (hide-not-delete) but is no longer exposed on screen. */}
      {visibleShops.map((s) => {
        const hosp = hospiceById.get(s.hospiceId) ?? null;
        const dim = selectedId !== null && s.hospiceId !== selectedId;
        const dimmedNation = hosp ? nationDim(hosp.nation) : false;
        return (
          <ShopMarker
            key={s.id}
            shop={s}
            icon={shopIcons.get(hosp?.color ?? '#666')}
            hospiceName={hosp ? hosp.name : null}
            opacity={dimmedNation ? 0.15 : dim ? 0.25 : 1}
            onSelect={onSelect}
          />
        );
      })}

      {/* hospice markers */}
      {visibleHospices.map((h) => (
        <HospiceMarker
          key={h.id}
          hospice={h}
          icon={hospiceIcons.get(h.color)}
          opacity={nationDim(h.nation) ? 0.15 : selectedId !== null && selectedId !== h.id ? 0.35 : 1}
          onSelect={onSelect}
        />
      ))}
      </MapContainer>
    </div>
  );
}
