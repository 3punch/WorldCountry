import { fa } from '../data';
import type { LogEntry } from '../game/engine';

interface Props {
  turn: number;
  before: number;
  after: number;
  entries: LogEntry[];
  onClose: () => void;
}

export default function TurnReport({ turn, before, after, entries, onClose }: Props) {
  const delta = after - before;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h3>گزارش نوبت {fa(turn)}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
            ✕
          </button>
        </header>

        <div className="modal-body">
          <div className="battle-rows">
            <div className="battle-row">
              <span>سرزمین‌های تو</span>
              <b>
                {fa(before)} ← {fa(after)}
              </b>
            </div>
            <div className="battle-row">
              <span>تغییر خالص</span>
              <b className={delta < 0 ? 'warn' : 'gold'}>
                {delta > 0 ? '+' : ''}
                {fa(delta)}
              </b>
            </div>
          </div>

          <ul className="feed">
            {entries.length === 0 && <li className="muted">در این نوبت اتفاق خاصی نیفتاد.</li>}
            {entries.map((entry) => (
              <li key={entry.id} className={`feed-item feed-${entry.kind}`}>
                <span>{entry.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <footer className="modal-foot">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            ادامه
          </button>
        </footer>
      </div>
    </div>
  );
}
