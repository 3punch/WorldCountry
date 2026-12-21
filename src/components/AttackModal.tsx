import { useMemo, useState } from 'react';
import { COUNTRY, fa } from '../data';
import {
  HOME_GARRISON,
  NAVAL_COST,
  attackOdds,
  defenseOf,
  reachBetween,
  suggestedCommit,
  terrainMultiplier,
  type GameState,
} from '../game/engine';

interface Props {
  state: GameState;
  fromId: string;
  toId: string;
  onClose: () => void;
  onConfirm: (commit: number) => void;
}

export default function AttackModal({ state, fromId, toId, onClose, onConfirm }: Props) {
  const from = COUNTRY[fromId];
  const to = COUNTRY[toId];
  const source = state.territories[fromId];
  const target = state.territories[toId];
  const maxCommit = Math.max(1, source.troops - HOME_GARRISON);
  const suggested = useMemo(() => suggestedCommit(state, fromId, toId), [state, fromId, toId]);
  const [commit, setCommit] = useState(suggested);
  const presets = [
    { label: 'نصف', value: Math.max(1, Math.round(maxCommit / 2)) },
    { label: 'پیشنهادی', value: suggested },
    { label: 'همه', value: maxCommit },
  ];

  const via = reachBetween(fromId, toId) ?? 'land';
  const cost = via === 'sea' ? NAVAL_COST : 0;
  const odds = useMemo(() => attackOdds(state, fromId, toId, commit), [state, fromId, toId, commit]);
  const percent = Math.round(odds.chance * 100);
  const targetOwner = target.owner ? state.factions[target.owner] : null;
  const treasury = state.factions[state.playerId].treasury;

  const tone = percent >= 70 ? 'good' : percent >= 45 ? 'mid' : 'bad';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div className="versus">
            <span className={`fi fi-${from.cca2} flag-md`} />
            <span className="arrow">←</span>
            <span className={`fi fi-${to.cca2} flag-md`} />
          </div>
          <h3>
            حمله به {to.name}
            {targetOwner && <small className="muted"> ({targetOwner.name})</small>}
          </h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
            ✕
          </button>
        </header>

        <div className="modal-body">
          <div className="battle-rows">
            <div className="battle-row">
              <span>نیروی حمله</span>
              <b>{fa(commit)}</b>
            </div>
            <div className="battle-row">
              <span>دفاع دشمن</span>
              <b>
                {fa(defenseOf(state, toId))}
                <small className="muted">
                  {' '}
                  ({fa(target.troops)} لشکر × {terrainMultiplier(toId).toFixed(2)} زمین
                  {target.fort > 0 ? ` × استحکام ${fa(target.fort)}` : ''})
                </small>
              </b>
            </div>
            <div className="battle-row">
              <span>نوع عملیات</span>
              <b>{via === 'sea' ? `دریایی · ${fa(cost)} اعتبار` : 'زمینی'}</b>
            </div>
            <div className="battle-row">
              <span>باقی‌مانده در مبدأ</span>
              <b className={source.troops - commit <= HOME_GARRISON ? 'warn' : ''}>
                {fa(source.troops - commit)} لشکر
              </b>
            </div>
          </div>

          <label className="slider-label" htmlFor="commit">
            چند لشکر بفرستی؟ <b>{fa(commit)}</b> از {fa(maxCommit)}
          </label>
          <input
            id="commit"
            type="range"
            min={1}
            max={maxCommit}
            value={commit}
            onChange={(e) => setCommit(Number(e.target.value))}
            className="slider"
          />
          <div className="presets" role="group" aria-label="مقدار آماده">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                className={commit === p.value ? 'preset is-on' : 'preset'}
                onClick={() => setCommit(p.value)}
              >
                {p.label}
                <b>{fa(p.value)}</b>
              </button>
            ))}
          </div>

          <div className={`odds odds-${tone}`}>
            <div className="odds-bar">
              <span style={{ width: `${percent}%` }} />
            </div>
            <div className="odds-text">
              <span>شانس پیروزی</span>
              <b>{fa(percent)}٪</b>
            </div>
          </div>

          <p className="muted small">
            اگر ببری، بازمانده‌ها در سرزمین فتح‌شده می‌مانند. اگر ببازی، همه‌ی نیروی فرستاده‌شده از
            دست می‌رود و دشمن آسیب می‌بیند.
          </p>
          {source.troops - commit <= HOME_GARRISON && (
            <p className="warn small">
              هشدار: پادگان مبدأ تقریباً خالی می‌شود و در نوبت دشمن آسیب‌پذیر است.
            </p>
          )}
        </div>

        <footer className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            انصراف
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={treasury < cost || state.ap <= 0}
            onClick={() => onConfirm(commit)}
          >
            {via === 'sea' ? 'حمله دریایی' : 'شروع حمله'}
            <small>۱ فرمان</small>
          </button>
        </footer>
      </div>
    </div>
  );
}
