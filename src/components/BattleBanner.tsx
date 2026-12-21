import { fa } from '../data';
import type { AttackReport } from '../game/engine';

export default function BattleBanner({ report }: { report: AttackReport }) {
  const won = report.captured;
  return (
    <div className={won ? 'battle-banner is-win' : 'battle-banner is-loss'} role="status">
      <strong>{won ? `${report.targetName} فتح شد` : `حمله به ${report.targetName} دفع شد`}</strong>
      <span>
        تلفات تو <b>{fa(report.attackerLoss)}</b>
        <i aria-hidden>·</i>
        تلفات دشمن <b>{fa(report.defenderLoss)}</b>
        {report.plunder > 0 && (
          <>
            <i aria-hidden>·</i>
            غنیمت <b className="gold">+{fa(report.plunder)}</b>
          </>
        )}
      </span>
      {report.capitalOf && <em>پایتخت {report.capitalOf} سقوط کرد!</em>}
    </div>
  );
}
