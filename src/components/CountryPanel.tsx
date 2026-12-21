import { COUNTRY, areaLabel, compact, fa, money, populationLabel } from '../data';
import {
  FORTIFY_COST,
  MAX_FORT,
  RECRUIT_COST,
  canTransfer,
  defenseOf,
  terrainMultiplier,
  type GameState,
} from '../game/engine';

interface Props {
  state: GameState;
  selectedId: string | null;
  sourceId: string | null;
  onSelectSource: (id: string | null) => void;
  onRecruit: (count: number) => void;
  onFortify: () => void;
  onTransfer: (fromId: string, toId: string) => void;
}

export default function CountryPanel({
  state,
  selectedId,
  sourceId,
  onSelectSource,
  onRecruit,
  onFortify,
  onTransfer,
}: Props) {
  const country = selectedId ? COUNTRY[selectedId] : null;

  if (!country || !selectedId) {
    return (
      <section className="card card-hint">
        <h3>فرماندهی</h3>
        <p>
          اول یکی از سرزمین‌های خودت را روی نقشه بزن تا پایگاه حمله شود، بعد روی همسایه بزن تا نبرد را
          بچینی.
        </p>
        <ul>
          <li>
            <b>جذب نیرو</b> با اعتبار خزانه انجام می‌شود.
          </li>
          <li>
            <b>استحکام</b> دفاع سرزمین را بالا می‌برد.
          </li>
          <li>هر نوبت چند <b>فرمان</b> برای حمله داری؛ با احتیاط خرجشان کن.</li>
          <li>
            رنگ هدف‌ها شانس پیروزی را نشان می‌دهد: <b className="good-text">سبز</b> مطمئن،{' '}
            <b className="gold">طلایی</b> متوسط، <b className="warn">قرمز</b> پرخطر.
          </li>
          <li>
            فتح <b>پایتخت رقیب</b> نصف خزانه‌اش را به تو می‌دهد و ارتشش را متزلزل می‌کند.
          </li>
        </ul>
      </section>
    );
  }

  const territory = state.territories[selectedId];
  const owner = territory.owner ? state.factions[territory.owner] : null;
  const mine = territory.owner === state.playerId;
  const treasury = state.factions[state.playerId].treasury;
  const defense = defenseOf(state, selectedId);
  const neighbours = country.borders.length;

  return (
    <section className="card">
      <header className="card-head">
        <span className={`fi fi-${country.cca2} flag-lg`} aria-hidden />
        <div>
          <h2>{country.name}</h2>
          <p className="muted">
            {country.regionFa}
            {country.subregion ? ` · ${country.subregion}` : ''}
          </p>
        </div>
        <span className="owner-chip" style={{ borderColor: owner?.color ?? '#475569' }}>
          <i style={{ background: owner?.color ?? '#475569' }} />
          {owner?.name ?? 'مستقل'}
        </span>
      </header>

      <dl className="stat-grid">
        <div>
          <dt>پایتخت</dt>
          <dd>{country.capital}</dd>
        </div>
        <div>
          <dt>جمعیت</dt>
          <dd>{populationLabel(country.population)}</dd>
        </div>
        <div>
          <dt>اقتصاد</dt>
          <dd>{money(country.gdp)}</dd>
        </div>
        <div>
          <dt>مساحت</dt>
          <dd>{areaLabel(country.area)}</dd>
        </div>
        <div>
          <dt>درآمد نوبت</dt>
          <dd className="gold">+{fa(country.income)}</dd>
        </div>
        <div>
          <dt>همسایه‌ها</dt>
          <dd>{fa(neighbours)}</dd>
        </div>
      </dl>

      <div className="mil-box">
        <div>
          <span className="mil-label">پادگان</span>
          <strong className="mil-value">{fa(territory.troops)}</strong>
        </div>
        <div>
          <span className="mil-label">قدرت دفاعی</span>
          <strong className="mil-value">{fa(defense)}</strong>
          <span className="muted small">×{terrainMultiplier(selectedId).toFixed(2)} زمین</span>
        </div>
        <div>
          <span className="mil-label">استحکام</span>
          <span className="pips">
            {Array.from({ length: MAX_FORT }, (_, i) => (
              <i key={i} className={i < territory.fort ? 'on' : ''} />
            ))}
          </span>
        </div>
      </div>

      {mine ? (
        <div className="actions">
          <div className="action-row">
            <span className="muted small">جذب نیرو ({fa(RECRUIT_COST)} اعتبار هر لشکر)</span>
            <div className="btn-group">
              {[5, 10, 25].map((n) => (
                <button
                  key={n}
                  type="button"
                  className="btn btn-ghost"
                  disabled={treasury < n * RECRUIT_COST}
                  onClick={() => onRecruit(n)}
                >
                  +{fa(n)}
                  <small>{fa(n * RECRUIT_COST)}</small>
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost wide"
            disabled={territory.fort >= MAX_FORT || treasury < FORTIFY_COST}
            onClick={onFortify}
          >
            ساخت استحکام
            <small>{fa(FORTIFY_COST)} اعتبار</small>
          </button>
          {sourceId && sourceId !== selectedId && (
            <button
              type="button"
              className="btn btn-outline wide"
              disabled={!canTransfer(state, sourceId, selectedId).ok}
              title={canTransfer(state, sourceId, selectedId).reason}
              onClick={() => onTransfer(sourceId, selectedId)}
            >
              انتقال نیرو از {COUNTRY[sourceId].name}
              <small>
                {fa(state.moves)}/{fa(state.maxMoves)} جابجایی
              </small>
            </button>
          )}
          <button
            type="button"
            className={sourceId === selectedId ? 'btn btn-primary wide' : 'btn btn-outline wide'}
            onClick={() => onSelectSource(sourceId === selectedId ? null : selectedId)}
          >
            {sourceId === selectedId ? 'مبادی حمله انتخاب شد ✓' : 'انتخاب به‌عنوان مبادی حمله'}
          </button>
        </div>
      ) : (
        <div className="actions">
          <p className="muted small">
            {sourceId
              ? 'اگر این سرزمین در دسترس باشد، با خط‌چین طلایی روی نقشه مشخص می‌شود.'
              : 'برای حمله، اول یک سرزمین از خودت را انتخاب کن.'}
          </p>
          <div className="neighbour-flags">
            {country.borders.slice(0, 8).map((b) => (
              <span key={b} className={`fi fi-${COUNTRY[b].cca2}`} title={COUNTRY[b].name} />
            ))}
            {country.borders.length > 8 && <span className="muted small">+{country.borders.length - 8}</span>}
          </div>
          {country.estimated && (
            <p className="muted small">آمار اقتصادی این کشور در داده‌های بانک جهانی ناقص بود و تخمین زده شده.</p>
          )}
        </div>
      )}

      <footer className="card-foot">
        <span>
          قدرت کشور <b>{fa(country.power)}</b>
        </span>
        <span>
          تولید ناخالص <b>{compact(country.gdp)}</b>
        </span>
      </footer>
    </section>
  );
}
