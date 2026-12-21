import { useState } from 'react';
import { COUNTRY, fa } from '../data';
import type { GameState } from '../game/engine';

interface Props {
  state: GameState;
  fromId: string;
  toId: string;
  onClose: () => void;
  onConfirm: (count: number) => void;
}

export default function TransferModal({ state, fromId, toId, onClose, onConfirm }: Props) {
  const from = COUNTRY[fromId];
  const to = COUNTRY[toId];
  const source = state.territories[fromId];
  const target = state.territories[toId];
  const max = Math.max(1, source.troops - 1);
  const [count, setCount] = useState(Math.max(1, Math.round(max / 2)));
  const presets = [
    { label: 'یک‌چهارم', value: Math.max(1, Math.round(max / 4)) },
    { label: 'نصف', value: Math.max(1, Math.round(max / 2)) },
    { label: 'همه', value: max },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div className="versus">
            <span className={`fi fi-${from.cca2} flag-md`} />
            <span className="arrow arrow-ally">←</span>
            <span className={`fi fi-${to.cca2} flag-md`} />
          </div>
          <h3>انتقال نیرو به {to.name}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
            ✕
          </button>
        </header>

        <div className="modal-body">
          <div className="battle-rows">
            <div className="battle-row">
              <span>{from.name}</span>
              <b>
                {fa(source.troops)} ← {fa(source.troops - count)}
              </b>
            </div>
            <div className="battle-row">
              <span>{to.name}</span>
              <b className="good-text">
                {fa(target.troops)} ← {fa(target.troops + count)}
              </b>
            </div>
          </div>

          <label className="slider-label" htmlFor="transfer">
            چند لشکر منتقل شود؟ <b>{fa(count)}</b> از {fa(max)}
          </label>
          <input
            id="transfer"
            type="range"
            min={1}
            max={max}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="slider"
          />
          <div className="presets" role="group" aria-label="مقدار آماده">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                className={count === p.value ? 'preset is-on' : 'preset'}
                onClick={() => setCount(p.value)}
              >
                {p.label}
                <b>{fa(p.value)}</b>
              </button>
            ))}
          </div>

          <p className="muted small">
            جابجایی فرمان مصرف نمی‌کند. هر نوبت {fa(state.maxMoves)} جابجایی داری — {fa(state.moves)} باقی مانده.
          </p>
        </div>

        <footer className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            انصراف
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onConfirm(count)}>
            انتقال
          </button>
        </footer>
      </div>
    </div>
  );
}
