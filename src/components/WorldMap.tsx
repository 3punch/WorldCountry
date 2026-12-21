import {
  memo,
  useCallback,
  useMemo,
  useRef,
  useState,
  type MouseEvent as RMouseEvent,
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
/** Finger jitter allowance before a tap becomes a drag (client px). */
const TAP_SLOP = 8;

export type Tone = 'good' | 'mid' | 'bad' | 'ally';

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

type View = { k: number; x: number; y: number };

function clampView(v: View): View {
  const k = clamp(v.k, MIN_K, MAX_K);
  return { k, x: clamp(v.x, W * (1 - k), 0), y: clamp(v.y, H * (1 - k), 0) };
}

interface Props {
  state: GameState;
  selectedId: string | null;
  sourceId: string | null;
  reachable: Map<string, Tone>;
  flash: { id: string; key: number } | null;
  onPick: (id: string) => void;
}

type GeoFeature = { id?: string | number; type: string; geometry: unknown; properties: unknown };

/** Only re-renders when its own fill or state class changes — panning never touches it. */
const LandPath = memo(function LandPath({ id, d, fill, cls }: { id: string; d: string; fill: string; cls: string }) {
  return <path d={d} className={cls} fill={fill} data-id={id} />;
});

function idFromEvent(e: { target: EventTarget }): string | null {
  const el = e.target as Element | null;
  return el?.getAttribute?.('data-id') ?? null;
}

export default function WorldMap({ state, selectedId, sourceId, reachable, flash, onPick }: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const stageRef = useRef<SVGGElement | null>(null);
  const viewRef = useRef<View>({ k: 1, x: 0, y: 0 });
  const frameRef = useRef(0);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const gestureRef = useRef<{
    view: View;
    origin: { x: number; y: number };
    dist: number;
    mid: { x: number; y: number };
  } | null>(null);
  const downRef = useRef<{ x: number; y: number } | null>(null);
  const movedRef = useRef(false);

  const [zoomed, setZoomed] = useState(false);
  const [hover, setHover] = useState<string | null>(null);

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
      neutral: geo.shapes
        .filter((s) => !s.id)
        .map((s) => <path key={s.ccn3} d={s.d} className="land-neutral" />),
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

  /** Writes the transform straight to the DOM, at most once per frame. */
  const applyView = useCallback((next: View) => {
    const v = clampView(next);
    viewRef.current = v;
    if (!frameRef.current) {
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = 0;
        const cur = viewRef.current;
        stageRef.current?.setAttribute('transform', `translate(${cur.x} ${cur.y}) scale(${cur.k})`);
      });
    }
    setZoomed(v.k > 1.02);
  }, []);

  /** Client coordinates → viewBox coordinates, honouring preserveAspectRatio="meet". */
  const toSvg = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0, s: 1 };
    const s = Math.min(rect.width / W, rect.height / H) || 1;
    const ox = (rect.width - W * s) / 2;
    const oy = (rect.height - H * s) / 2;
    return { x: (clientX - rect.left - ox) / s, y: (clientY - rect.top - oy) / s, s };
  };

  const zoomAt = (factor: number, cx: number, cy: number) => {
    const v = viewRef.current;
    const k = clamp(v.k * factor, MIN_K, MAX_K);
    if (k === v.k) return;
    const scale = k / v.k;
    applyView({ k, x: cx - (cx - v.x) * scale, y: cy - (cy - v.y) * scale });
  };

  const onWheel = (e: RWheelEvent<SVGSVGElement>) => {
    const p = toSvg(e.clientX, e.clientY);
    zoomAt(e.deltaY > 0 ? 0.86 : 1.16, p.x, p.y);
  };

  const beginGesture = () => {
    const pts = [...pointersRef.current.values()];
    const view = { ...viewRef.current };
    if (pts.length >= 2) {
      const [a, b] = pts;
      const mid = toSvg((a.x + b.x) / 2, (a.y + b.y) / 2);
      gestureRef.current = { view, origin: mid, dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, mid };
    } else if (pts.length === 1) {
      gestureRef.current = { view, origin: pts[0], dist: 0, mid: { x: 0, y: 0 } };
    } else {
      gestureRef.current = null;
    }
  };

  const setGesturing = (on: boolean) => {
    svgRef.current?.classList.toggle('is-gesturing', on);
  };

  const onPointerDown = (e: RPointerEvent<SVGSVGElement>) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 1) {
      movedRef.current = false;
      downRef.current = { x: e.clientX, y: e.clientY };
    } else {
      movedRef.current = true;
    }
    beginGesture();
  };

  const onPointerMove = (e: RPointerEvent<SVGSVGElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gestureRef.current;
    if (!g) return;
    const pts = [...pointersRef.current.values()];

    if (pts.length >= 2) {
      const [a, b] = pts;
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const mid = toSvg((a.x + b.x) / 2, (a.y + b.y) / 2);
      const k = clamp(g.view.k * (dist / g.dist), MIN_K, MAX_K);
      const px = (g.mid.x - g.view.x) / g.view.k;
      const py = (g.mid.y - g.view.y) / g.view.k;
      setGesturing(true);
      applyView({ k, x: mid.x - px * k, y: mid.y - py * k });
      return;
    }

    const down = downRef.current;
    if (down && !movedRef.current && Math.hypot(e.clientX - down.x, e.clientY - down.y) > TAP_SLOP) {
      movedRef.current = true;
    }
    if (!movedRef.current || g.view.k <= 1.02) return;
    const { s } = toSvg(0, 0);
    setGesturing(true);
    applyView({
      k: g.view.k,
      x: g.view.x + (e.clientX - g.origin.x) / s,
      y: g.view.y + (e.clientY - g.origin.y) / s,
    });
  };

  const onPointerEnd = (e: RPointerEvent<SVGSVGElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 0) setGesturing(false);
    beginGesture();
  };

  const onClick = (e: RMouseEvent<SVGGElement>) => {
    if (movedRef.current) return;
    const id = idFromEvent(e);
    if (id) onPick(id);
  };

  const onPointerOver = (e: RPointerEvent<SVGGElement>) => {
    if (e.pointerType !== 'mouse') return;
    setHover(idFromEvent(e));
  };

  const hovered = hover ? COUNTRY[hover] : null;
  const hoveredTerritory = hover ? state.territories[hover] : null;
  const hoveredOwner = hoveredTerritory?.owner ? state.factions[hoveredTerritory.owner] : null;
  const flashPoint = flash ? geo.points[flash.id] : null;

  const sourcePoint = sourceId ? geo.points[sourceId] : null;
  const arcs = sourcePoint
    ? [...reachable.entries()]
        .map(([id, tone]) => {
          const target = centerOf(id);
          return target ? { id, tone, d: arc(sourcePoint, target) } : null;
        })
        .filter((v): v is { id: string; tone: Tone; d: string } => v !== null)
    : [];

  const capitals = Object.values(state.factions)
    .filter((f) => f.alive && geo.points[f.capital])
    .map((f) => ({ ...f, ...geo.points[f.capital] }));

  const classFor = (id: string) => {
    const tone = reachable.get(id);
    let cls = 'land';
    if (state.territories[id]?.owner === state.playerId) cls += ' is-mine';
    if (selectedId === id) cls += ' is-selected';
    if (sourceId === id) cls += ' is-source';
    if (hover === id) cls += ' is-hovered';
    if (tone) cls += ` is-reachable odds-${tone}`;
    return cls;
  };

  return (
    <div className="map" onPointerLeave={() => setHover(null)}>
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
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        className={zoomed ? 'map-svg panning' : 'map-svg'}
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
        </defs>

        <rect width={W} height={H} fill="url(#sea)" />

        <g ref={stageRef} transform="translate(0 0) scale(1)">
          <path d={geo.graticule} className="graticule" />

          {decor.halo}
          {decor.relief}

          <g className="land-base" onClick={onClick} onPointerOver={onPointerOver}>
            {decor.neutral}
            {geo.shapes.map((s) =>
              s.id ? <LandPath key={s.ccn3} id={s.id} d={s.d} fill={fillFor(s.id)} cls={classFor(s.id)} /> : null,
            )}
          </g>

          {decor.grain}

          {arcs.length > 0 && (
            <g className="campaign-arcs" pointerEvents="none" aria-hidden>
              {arcs.map((a) => (
                <path key={a.id} d={a.d} className={`campaign-arc arc-${a.tone}`} />
              ))}
            </g>
          )}

          <g className="island-markers" onClick={onClick} onPointerOver={onPointerOver}>
            {geo.markers.map((m) => {
              const tone = reachable.get(m.id);
              const active = selectedId === m.id || sourceId === m.id;
              return (
                <g key={m.id}>
                  <circle cx={m.x} cy={m.y} r={7} className="marker-halo" fill={fillFor(m.id)} />
                  {/* invisible, generous hit area so tiny islands are tappable on a phone */}
                  <circle cx={m.x} cy={m.y} r={9} className="marker-hit" data-id={m.id} />
                  <circle
                    cx={m.x}
                    cy={m.y}
                    r={active ? 4.6 : 3}
                    className={[
                      'marker',
                      tone ? `is-reachable odds-${tone}` : '',
                      selectedId === m.id ? 'is-selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    fill={fillFor(m.id)}
                    data-id={m.id}
                  />
                </g>
              );
            })}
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
        <button type="button" onClick={() => zoomAt(1.4, W / 2, H / 2)} aria-label="بزرگ‌نمایی">
          +
        </button>
        <button type="button" onClick={() => zoomAt(0.72, W / 2, H / 2)} aria-label="کوچک‌نمایی">
          −
        </button>
        {zoomed && (
          <button type="button" onClick={() => applyView({ k: 1, x: 0, y: 0 })} aria-label="نمای کامل">
            ⤢
          </button>
        )}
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
        <span className="legend-sep legend-extra" />
        <span className="legend-dot legend-capital legend-extra">★</span>
        <span className="legend-extra">پایتخت</span>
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
