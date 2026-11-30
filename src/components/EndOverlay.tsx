import { COUNTRY, fa } from '../data';
import { ownedBy, scoreOf, worldGdpShare, type GameState } from '../game/engine';

interface Props {
  state: GameState;
  onRestart: () => void;
}

export default function EndOverlay({ state, onRestart }: Props) {
  const won = state.status === 'won';
  const owned = ownedBy(state, state.playerId);
  const share = Math.round(worldGdpShare(state, state.playerId) * 1000) / 10;

  return (
    <div className="modal-backdrop end-backdrop">
      <div className={won ? 'end-card win' : 'end-card lose'}>
        <div className="end-glyph">{won ? '🏆' : '🏳️'}</div>
        <h2>{won ? 'جهان زیر پرچم توست' : 'امپراتوری سقوط کرد'}</h2>
        <p className="muted">
          {won
            ? `با ${COUNTRY[state.factions[state.playerId].capital].name} شروع کردی و به ${fa(
                owned.length,
              )} سرزمین رسیدی.`
            : 'همه‌ی سرزمین‌هایت را از دست دادی. دوباره بلند شو.'}
        </p>

        <div className="end-stats">
          <div>
            <b>{fa(scoreOf(state))}</b>
            <span>امتیاز</span>
          </div>
          <div>
            <b>{fa(owned.length)}</b>
            <span>سرزمین</span>
          </div>
          <div>
            <b>{fa(share)}٪</b>
            <span>سهم اقتصاد جهان</span>
          </div>
          <div>
            <b>{fa(state.turn)}</b>
            <span>نوبت</span>
          </div>
          <div>
            <b>{fa(state.stats.captures)}</b>
            <span>فتح</span>
          </div>
          <div>
            <b>{fa(state.stats.lost)}</b>
            <span>از دست رفته</span>
          </div>
        </div>

        <button type="button" className="btn btn-primary wide big" onClick={onRestart}>
          یک حکومت تازه
        </button>
      </div>
    </div>
  );
}
