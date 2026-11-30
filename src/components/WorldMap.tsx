import {
  useMemo,
  useRef,
  useState,
  type PointerEvent as RPointerEvent,
  type WheelEvent as RWheelEvent,
} from 'react';
import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import topology from 'world-atlas/countries-110m.json';
import { BY_CCN3, COUNTRY, COUNTRIES, fa } from '../data';
import type { GameState } from '../game/engine';

const W = 1000;
const H = 520;
const MIN_K = 1;
const MAX_K = 10;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function neutralFill(power: number) {
  const light = 15 + Math.min(15, power * 0.17);
  return `hsl(212 21% ${light}%)`;
}

interface Props {
  state: GameState;
  selectedId: string | null;
  sourceId: string | null;
  reachable: Set<string>;
  flash: { id: string; key: number } | null;
  onPick: (id: string) => void;
}

type GeoFeature = { id?: string | number; type: string; geometry: unknown; properties: unknown };

export default function WorldMap({ state, selectedId, sourceId, reachable, flash, onPick }: Props) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const movedRef = useRef(false);

  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const [hover, setHover] = useState<{ id: string } | null>(null);

  const geo = useMemo(() => {
    const topo = topology as { objects: { countries: unknown } };
    const collection = feature(topo as never, topo.objects.countries as never) as unknown as {
      features: GeoFeature[];
    };
    const features = collection.features.filter((f) => String(f.id) !== '010');
    const visible = { type: 'FeatureCollection', features };
    const projection = geoNaturalEarth1().fitExtent(
      [
        [8, 10],
        [W - 8, H - 8],
      ],
      visible as never,
    );
    const path = geoPath(projection);

    const present = new Set<string>();
    const shapes: { ccn3: string; id: string | null; d: string }[] = [];
    for (const f of features) {
      const ccn3 = String(f.id);
      present.add(ccn3);
      const d = path(f as never);
      if (d) shapes.push({ ccn3, id: BY_CCN3[ccn3] ?? null, d });
    }

    const points: Record<string, { x: number; y: number }> = {};
    for (const c of COUNTRIES) {
      const p = projection([c.lng, c.lat]);
      if (p) points[c.id] = { x: p[0], y: p[1] };
    }

    const markers = COUNTRIES.filter((c) => !present.has(c.ccn3) && points[c.id]).map((c) => ({
      id: c.id,
      ...points[c.id],
    }));

    return { shapes, markers, points, graticule: path(geoGraticule10()) ?? '' };
  }, []);

  const fillFor = (id: string) => {
    const t = state.territories[id];
    if (!t) return '#141c28';
    if (t.owner) return state.factions[t.owner]?.color ?? '#64748b';
    return neutralFill(COUNTRY[id].power);
  };

  const zoomAt = (factor: number, cx: number, cy: number) => {
    setView((v) => {
      const k = clamp(v.k * factor, MIN_K, MAX_K);
      if (k === v.k) return v;
      const scale = k / v.k;
      return { k, x: cx - (cx - v.x) * scale, y: cy - (cy - v.y) * scale };
    });
  };

  const onWheel = (e: RWheelEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = ((e.clientX - rect.left) / rect.width) * W;
    const cy = ((e.clientY - rect.top) / rect.height) * H;
    zoomAt(e.deltaY > 0 ? 0.86 : 1.16, cx, cy);
  };

  const onPointerDown = (e: RPointerEvent<SVGSVGElement>) => {
    movedRef.current = false;
    if (view.k <= 1.02) return;
    dragRef.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
  };

  const onPointerMove = (e: RPointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    const rectSvg = svgRef.current?.getBoundingClientRect();
    if (!drag || !rectSvg) return;
    const dx = ((e.clientX - drag.x) / rectSvg.width) * W;
    const dy = ((e.clientY - drag.y) / rectSvg.height) * H;
    if (Math.abs(dx) + Math.abs(dy) > 3) movedRef.current = true;
    setView((v) => ({ ...v, x: drag.vx + dx, y: drag.vy + dy }));
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const pick = (id: string) => {
    if (movedRef.current) return;
    onPick(id);
  };

  const hovered = hover ? COUNTRY[hover.id] : null;
  const hoveredTerritory = hover ? state.territories[hover.id] : null;
  const hoveredOwner = hoveredTerritory?.owner ? state.factions[hoveredTerritory.owner] : null;
  const flashPoint = flash ? geo.points[flash.id] : null;

  return (
    <div className="map" ref={wrapRef} onPointerLeave={() => setHover(null)}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        className={view.k > 1.02 ? 'map-svg panning' : 'map-svg'}
      >
        <defs>
          <radialGradient id="ocean" cx="50%" cy="45%" r="75%">
            <stop offset="0%" stopColor="#0b1a2b" />
            <stop offset="100%" stopColor="#050a12" />
          </radialGradient>
        </defs>

        <rect width={W} height={H} fill="url(#ocean)" />

        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          <path d={geo.graticule} className="graticule" />

          {geo.shapes.map((s) => {
            if (!s.id) return <path key={s.ccn3} d={s.d} className="land-neutral" />;
            const id = s.id;
            const cls = [
              'land',
              selectedId === id ? 'is-selected' : '',
              sourceId === id ? 'is-source' : '',
              hover?.id === id ? 'is-hovered' : '',
              reachable.has(id) ? 'is-reachable' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <path
                key={s.ccn3}
                d={s.d}
                className={cls}
                fill={fillFor(id)}
                onClick={() => pick(id)}
                onPointerEnter={() => setHover({ id })}
              />
            );
          })}

          {geo.markers.map((m) => (
            <circle
              key={m.id}
              cx={m.x}
              cy={m.y}
              r={selectedId === m.id || sourceId === m.id ? 5.4 : 3.4}
              className={[
                'marker',
                reachable.has(m.id) ? 'is-reachable' : '',
                selectedId === m.id ? 'is-selected' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              fill={fillFor(m.id)}
              onClick={() => pick(m.id)}
              onPointerEnter={() => setHover({ id: m.id })}
            />
          ))}

          {flash && flashPoint && (
            <circle
              key={flash.key}
              className="ping"
              cx={flashPoint.x}
              cy={flashPoint.y}
              r={5}
              fill="none"
              stroke="#fbbf24"
            />
          )}
        </g>
      </svg>

      <div className="map-controls">
        <button type="button" onClick={() => zoomAt(1.3, W / 2, H / 2)} aria-label="بزرگ‌نمایی">
          +
        </button>
        <button type="button" onClick={() => zoomAt(0.77, W / 2, H / 2)} aria-label="کوچک‌نمایی">
          −
        </button>
        <button type="button" onClick={() => setView({ k: 1, x: 0, y: 0 })} aria-label="نمای کامل">
          ⤢
        </button>
      </div>

      <div className="map-legend">
        <span className="legend-dot" style={{ background: state.factions[state.playerId].color }} />
        قلمرو تو
        <span className="legend-sep" />
        <span className="legend-dot legend-rival" />
        رقبا
        <span className="legend-sep" />
        <span className="legend-dot legend-neutral" />
        مستقل
      </div>

      {hovered && hoveredTerritory && (
        <div className="map-tip">
          <div className="tip-head">
            <span className={`fi fi-${hovered.cca2} tip-flag`} />
            <strong>{hovered.name}</strong>
          </div>
          <div className="tip-row">
            <span>پادگان</span>
            <b>{fa(hoveredTerritory.troops)}</b>
          </div>
          <div className="tip-row">
            <span>مالک</span>
            <b style={{ color: hoveredOwner?.color ?? '#94a3b8' }}>{hoveredOwner?.name ?? 'مستقل'}</b>
          </div>
        </div>
      )}
    </div>
  );
}
