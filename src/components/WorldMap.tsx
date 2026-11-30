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
  const light = 14 + Math.min(13, power * 0.16);
  return `hsl(207 26% ${light}%)`;
}

const STAR = 'M0,-3.6 L0.95,-0.95 L3.6,0 L0.95,0.95 L0,3.6 L-0.95,0.95 L-3.6,0 L-0.95,-0.95 Z';

function arc(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const bow = Math.min(70, len * 0.2);
  const cx = (a.x + b.x) / 2 - (dy / len) * bow;
  const cy = (a.y + b.y) / 2 + (dx / len) * bow;
  return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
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
    const shapes: { ccn3: string; id: string | null; d: string; cx: number; cy: number }[] = [];
    for (const f of features) {
      const ccn3 = String(f.id);
      present.add(ccn3);
      const d = path(f as never);
      const [cx, cy] = path.centroid(f as never);
      if (d) shapes.push({ ccn3, id: BY_CCN3[ccn3] ?? null, d, cx, cy });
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

  /** Static decoration: continental halo + light/shadow pass. Never re-created on selection. */
  const decor = useMemo(() => {
    const paths = geo.shapes.map((s) => s.d);
    return {
      halo: (
        <g className="coast-halo" filter="url(#coastBlur)" aria-hidden>
          {paths.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      ),
      relief: (
        <g className="land-relief" pointerEvents="none" aria-hidden>
          {paths.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      ),
      grain: (
        <g className="land-grain" pointerEvents="none" aria-hidden>
          {paths.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      ),
    };
  }, [geo]);

  const fillFor = (id: string) => {
    const t = state.territories[id];
    if (!t) return '#121b27';
    if (t.owner) return state.factions[t.owner]?.color ?? '#64748b';
    return neutralFill(COUNTRY[id].power);
  };

  const centerOf = (id: string): { x: number; y: number } | null => {
    const point = geo.points[id];
    if (point) return point;
    const shape = geo.shapes.find((s) => s.id === id);
    return shape ? { x: shape.cx, y: shape.cy } : null;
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

  const sourcePoint = sourceId ? geo.points[sourceId] : null;
  const arcs = sourcePoint
    ? [...reachable]
        .map((id) => {
          const target = centerOf(id);
          return target ? { id, d: arc(sourcePoint, target) } : null;
        })
        .filter((v): v is { id: string; d: string } => v !== null)
    : [];

  const capitals = Object.values(state.factions)
    .filter((f) => f.alive && geo.points[f.capital])
    .map((f) => ({ ...f, ...geo.points[f.capital] }));

  return (
    <div className="map" ref={wrapRef} onPointerLeave={() => setHover(null)}>
      <div className="map-atmos" aria-hidden>
        <i />
        <i />
        <i />
      </div>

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
          <radialGradient id="sea" cx="42%" cy="34%" r="86%">
            <stop offset="0%" stopColor="#123247" />
            <stop offset="38%" stopColor="#0a1d2c" />
            <stop offset="100%" stopColor="#03070d" />
          </radialGradient>

          <linearGradient id="landRelief" gradientUnits="userSpaceOnUse" x1="40" y1="0" x2="520" y2={H}>
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.2" />
            <stop offset="42%" stopColor="#ffffff" stopOpacity="0.03" />
            <stop offset="72%" stopColor="#000000" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.46" />
          </linearGradient>

          <linearGradient id="landGrain" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W} y2={H}>
            <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.16" />
            <stop offset="50%" stopColor="#7dd3fc" stopOpacity="0" />
            <stop offset="100%" stopColor="#f6c877" stopOpacity="0.1" />
          </linearGradient>

          <radialGradient id="blast">
            <stop offset="0%" stopColor="#fff8e1" stopOpacity="0.95" />
            <stop offset="45%" stopColor="#f6c877" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#f6c877" stopOpacity="0" />
          </radialGradient>

          <filter id="coastBlur" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="3" />
          </filter>

          <filter id="softGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="1.6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect width={W} height={H} fill="url(#sea)" />

        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          <path d={geo.graticule} className="graticule" />

          {decor.halo}
          {decor.relief}

          <g className="land-base">
            {geo.shapes.map((s) => {
              if (!s.id) return <path key={s.ccn3} d={s.d} className="land-neutral" />;
              const id = s.id;
              const territory = state.territories[id];
              const cls = [
                'land',
                territory?.owner === state.playerId ? 'is-mine' : '',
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
          </g>

          {decor.grain}

          {arcs.length > 0 && (
            <g className="campaign-arcs" pointerEvents="none" aria-hidden>
              {arcs.map((a) => (
                <path key={a.id} d={a.d} className="campaign-arc" />
              ))}
            </g>
          )}

          <g className="island-markers">
            {geo.markers.map((m) => (
              <g key={m.id}>
                <circle cx={m.x} cy={m.y} r={7} className="marker-halo" fill={fillFor(m.id)} />
                <circle
                  cx={m.x}
                  cy={m.y}
                  r={selectedId === m.id || sourceId === m.id ? 4.6 : 3}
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
              </g>
            ))}
          </g>

          <g className="capitals" pointerEvents="none" aria-hidden>
            {capitals.map((c) => (
              <g
                key={c.id}
                className={c.isPlayer ? 'capital is-mine' : 'capital'}
                transform={`translate(${c.x} ${c.y})`}
              >
                <circle className="capital-aura" r={c.isPlayer ? 13 : 9} fill={c.color} />
                <path
                  className="capital-star"
                  d={STAR}
                  fill={c.isPlayer ? '#fff6dd' : c.color}
                  stroke={c.isPlayer ? '#f6c877' : 'rgba(3,7,12,0.75)'}
                  strokeWidth={0.5}
                  transform={c.isPlayer ? 'scale(1.15)' : undefined}
                />
              </g>
            ))}
          </g>

          {flash && flashPoint && (
            <g key={flash.key} pointerEvents="none" aria-hidden>
              <circle className="blast-core" cx={flashPoint.x} cy={flashPoint.y} r={26} fill="url(#blast)" />
              <circle className="ping" cx={flashPoint.x} cy={flashPoint.y} r={5} fill="none" stroke="#f6c877" />
              <circle
                className="ping ping-late"
                cx={flashPoint.x}
                cy={flashPoint.y}
                r={5}
                fill="none"
                stroke="#fff6dd"
              />
            </g>
          )}
        </g>
      </svg>

      <div className="map-vignette" aria-hidden />
      <div className="map-grain" aria-hidden />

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
        <span className="legend-sep" />
        <span className="legend-dot legend-capital">★</span>
        پایتخت
      </div>

      {hovered && hoveredTerritory && (
        <div className="map-tip">
          <div className="tip-head">
            <span className={`fi fi-${hovered.cca2} tip-flag`} />
            <div className="tip-title">
              <strong>{hovered.name}</strong>
              <small>{hovered.capital}</small>
            </div>
          </div>
          <div className="tip-row">
            <span>پادگان</span>
            <b>{fa(hoveredTerritory.troops)}</b>
          </div>
          <div className="tip-row">
            <span>درآمد</span>
            <b className="gold">+{fa(hovered.income)}</b>
          </div>
          <div className="tip-row">
            <span>مالک</span>
            <b style={{ color: hoveredOwner?.color ?? '#94a3b8' }}>{hoveredOwner?.name ?? 'مستقل'}</b>
          </div>
          {hoveredTerritory.fort > 0 && (
            <div className="tip-row">
              <span>استحکام</span>
              <b>{fa(hoveredTerritory.fort)}</b>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
