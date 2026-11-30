import { useMemo, useState } from 'react';
import { COUNTRIES, WORLD, fa } from '../data';
import { DIFFICULTY, type Difficulty, type GameState } from '../game/engine';

interface Props {
  saved: GameState | null;
  onStart: (countryId: string, difficulty: Difficulty) => void;
  onContinue: () => void;
}

const ORDER: Difficulty[] = ['easy', 'normal', 'hard'];

function tierOf(power: number) {
  const max = COUNTRIES[0]?.power ?? 150;
  return Math.max(1, Math.min(5, Math.round((power / max) * 5)));
}

export default function StartScreen({ saved, onStart, onContinue }: Props) {
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(null);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.name.includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.capital.includes(q) ||
        c.capitalEn.toLowerCase().includes(q),
    );
  }, [query]);

  const pickedCountry = picked ? COUNTRIES.find((c) => c.id === picked) : null;

  const random = () => {
    const pool = COUNTRIES.filter((c) => c.power > 20 && c.power < 90);
    const c = pool[Math.floor(Math.random() * pool.length)];
    setPicked(c.id);
  };

  return (
    <div className="start">
      <div className="start-grid">
        <section className="hero">
          <div className="brand-mark">
            <span className="brand-glyph">◈</span>
            <span>WorldCountry</span>
          </div>
          <h1>
            جهان‌<span>گشا</span>
          </h1>
          <div className="hero-rule" aria-hidden>
            <i />
          </div>
          <p className="tagline">
            یک بازی استراتژی نوبتی روی نقشه‌ی واقعی جهان. کشورت را انتخاب کن، با اقتصاد و ارتش واقعی‌اش
            بساز، و قاره‌ها را یکی‌یکی به قلمروت اضافه کن.
          </p>

          <div className="fact-strip">
            <div>
              <b>{fa(WORLD.count)}</b>
              <span>کشور قابل بازی</span>
            </div>
            <div>
              <b>{(WORLD.totalGdp / 1e12).toFixed(0)}T$</b>
              <span>اقتصاد جهانی</span>
            </div>
            <div>
              <b>{WORLD.dataYear}</b>
              <span>داده‌های بانک جهانی</span>
            </div>
          </div>

          <div className="difficulty">
            <span className="label">درجه‌ی سختی</span>
            <div className="seg">
              {ORDER.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={difficulty === d ? 'seg-item active' : 'seg-item'}
                  onClick={() => setDifficulty(d)}
                >
                  <b>{DIFFICULTY[d].label}</b>
                  <small>{DIFFICULTY[d].note}</small>
                </button>
              ))}
            </div>
          </div>

          {saved && (
            <button type="button" className="btn btn-outline wide big" onClick={onContinue}>
              ادامه‌ی بازی ذخیره‌شده
              <small>
                نوبت {fa(saved.turn)} · {saved.factions[saved.playerId].name}
              </small>
            </button>
          )}
        </section>

        <section className="picker">
          <div className="picker-head">
            <h2>کشورت را انتخاب کن</h2>
            <div className="picker-tools">
              <input
                type="search"
                placeholder="جست‌وجوی کشور یا پایتخت…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="search"
              />
              <button type="button" className="btn btn-ghost" onClick={random}>
                تصادفی
              </button>
            </div>
          </div>

          <div className="country-list">
            {list.map((c) => (
              <button
                key={c.id}
                type="button"
                className={picked === c.id ? 'country-row active' : 'country-row'}
                onClick={() => setPicked(c.id)}
              >
                <span className={`fi fi-${c.cca2} flag-sm`} />
                <span className="cr-main">
                  <b>{c.name}</b>
                  <small>
                    {c.regionFa} · {c.capital}
                  </small>
                </span>
                <span className="cr-power" title={`قدرت ${fa(c.power)}`}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <i key={i} className={i < tierOf(c.power) ? 'on' : ''} />
                  ))}
                </span>
              </button>
            ))}
            {list.length === 0 && <p className="muted empty">کشوری با این نام پیدا نشد.</p>}
          </div>

          <div className="picker-foot">
            {pickedCountry ? (
              <>
                <span className={`fi fi-${pickedCountry.cca2} flag-md`} />
                <div className="pf-name">
                  <b>{pickedCountry.name}</b>
                  <small>
                    پایتخت {pickedCountry.capital} · درآمد {fa(pickedCountry.income)} · پادگان{' '}
                    {fa(pickedCountry.garrison)}
                  </small>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onStart(pickedCountry.id, difficulty)}
                >
                  شروع حکومت
                </button>
              </>
            ) : (
              <p className="muted">یک کشور از فهرست انتخاب کن — کشورهای ضعیف‌تر، بازی سخت‌تری می‌سازند.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
