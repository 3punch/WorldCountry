import { useEffect, useMemo, useState } from 'react';
import WorldMap from './components/WorldMap';
import CountryPanel from './components/CountryPanel';
import AttackModal from './components/AttackModal';
import StartScreen from './components/StartScreen';
import EndOverlay from './components/EndOverlay';
import TurnReport from './components/TurnReport';
import TransferModal from './components/TransferModal';
import BattleBanner from './components/BattleBanner';
import type { Tone } from './components/WorldMap';
import { COUNTRY, fa } from './data';
import {
  DIFFICULTY,
  HOME_GARRISON,
  attack,
  attackOdds,
  bestSource,
  canAttack,
  transfer,
  type AttackReport,
  clearSave,
  createGame,
  endTurn,
  fortify,
  incomeOf,
  loadGame,
  ownedBy,
  recruit,
  saveGame,
  worldGdpShare,
  type Difficulty,
  type GameState,
  type LogEntry,
} from './game/engine';
import { setSoundEnabled, sfx, soundEnabled } from './audio';

type Screen = 'start' | 'game';

export default function App() {
  const [screen, setScreen] = useState<Screen>('start');
  const [game, setGame] = useState<GameState | null>(null);
  const [saved, setSaved] = useState<GameState | null>(() => loadGame());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ id: string; key: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ report: AttackReport; key: number } | null>(null);
  const [transferPair, setTransferPair] = useState<{ from: string; to: string } | null>(null);
  const [sound, setSound] = useState(() => soundEnabled());
  const [report, setReport] = useState<{
    turn: number;
    before: number;
    after: number;
    entries: LogEntry[];
  } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (game && screen === 'game') saveGame(game);
  }, [game, screen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTargetId(null);
        setTransferPair(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const reachable = useMemo(() => {
    const map = new Map<string, Tone>();
    if (!game || !sourceId) return map;
    const commit = game.territories[sourceId].troops - HOME_GARRISON;
    for (const id of Object.keys(game.territories)) {
      if (id === sourceId) continue;
      if (game.territories[id].owner === game.playerId) continue;
      if (!canAttack(game, sourceId, id).ok) continue;
      const { chance } = attackOdds(game, sourceId, id, commit);
      map.set(id, chance >= 0.7 ? 'good' : chance >= 0.45 ? 'mid' : 'bad');
    }
    return map;
  }, [game, sourceId]);

  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setBanner(null), 2800);
    return () => clearTimeout(timer);
  }, [banner]);

  const startGame = (countryId: string, difficulty: Difficulty) => {
    const next = createGame(countryId, difficulty);
    setGame(next);
    setScreen('game');
    setSelectedId(countryId);
    setSourceId(countryId);
    setTargetId(null);
    sfx.select();
  };

  const continueGame = () => {
    if (!saved) return;
    setGame(saved);
    setScreen('game');
    setSelectedId(saved.factions[saved.playerId].capital);
    setSourceId(null);
    sfx.select();
  };

  const pick = (id: string) => {
    if (!game || game.status !== 'playing') return;
    const territory = game.territories[id];
    if (territory.owner === game.playerId) {
      setSourceId(id);
      setSelectedId(id);
      sfx.select();
      return;
    }
    if (sourceId && reachable.has(id)) {
      setSelectedId(id);
      setTargetId(id);
      sfx.click();
      return;
    }
    // No usable source selected: pick the strongest bordering territory automatically.
    const auto = bestSource(game, id);
    if (auto && (!sourceId || selectedId === id)) {
      setSourceId(auto);
      setSelectedId(id);
      setTargetId(id);
      sfx.click();
      return;
    }
    if (sourceId && !reachable.has(id)) {
      const check = canAttack(game, sourceId, id);
      if (check.reason) setToast(auto ? `${check.reason} — دوباره بزن تا از ${COUNTRY[auto].name} حمله شود` : check.reason);
    }
    setSelectedId(id);
    sfx.click();
  };

  const doTransfer = (count: number) => {
    if (!game || !transferPair) return;
    const result = transfer(game, transferPair.from, transferPair.to, count);
    if ('error' in result) {
      setToast(result.error);
      return;
    }
    setGame(result.state);
    setSourceId(transferPair.to);
    setTransferPair(null);
    sfx.select();
  };

  const doRecruit = (count: number) => {
    if (!game || !selectedId) return;
    const result = recruit(game, selectedId, count);
    if ('error' in result) {
      setToast(result.error);
      return;
    }
    setGame(result.state);
    sfx.click();
  };

  const doFortify = () => {
    if (!game || !selectedId) return;
    const result = fortify(game, selectedId);
    if ('error' in result) {
      setToast(result.error);
      return;
    }
    setGame(result.state);
    sfx.click();
  };

  const doAttack = (commit: number) => {
    if (!game || !sourceId || !targetId) return;
    const result = attack(game, sourceId, targetId, commit);
    if ('error' in result) {
      setToast(result.error);
      return;
    }
    setGame(result.state);
    setTargetId(null);
    setBanner({ report: result.report, key: Date.now() });
    if (result.report.captured) {
      sfx.capture();
      setFlash({ id: targetId, key: Date.now() });
      setSelectedId(targetId);
      // Keep momentum: the freshly captured land becomes the next staging point if it can still fight.
      setSourceId(result.report.survivors > HOME_GARRISON ? targetId : null);
      navigator.vibrate?.(40);
    } else {
      sfx.fail();
      navigator.vibrate?.([30, 60, 30]);
    }
    if (result.state.status !== 'playing') finishRun(result.state);
  };

  const finishRun = (state: GameState) => {
    clearSave();
    setSaved(null);
    if (state.status === 'won') sfx.win();
    else sfx.lose();
  };

  const doEndTurn = () => {
    if (!game) return;
    const next = endTurn(game);
    const before = ownedBy(game, game.playerId).length;
    const after = ownedBy(next, next.playerId).length;
    const newEntries = next.log.filter((entry) => entry.id >= game.logSeq);
    setGame(next);
    setSourceId(null);
    setSelectedId(null);
    setTargetId(null);
    sfx.turn();
    if (next.status !== 'playing') {
      finishRun(next);
    } else {
      setReport({ turn: game.turn, before, after, entries: newEntries });
    }
  };

  const goMenu = () => {
    if (game) {
      saveGame(game);
      setSaved(game);
    }
    setScreen('start');
    setTargetId(null);
  };

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    setSoundEnabled(next);
    if (next) sfx.click();
  };

  if (screen === 'start' || !game) {
    return (
      <StartScreen
        saved={saved && saved.status === 'playing' ? saved : null}
        onStart={startGame}
        onContinue={continueGame}
      />
    );
  }

  const player = game.factions[game.playerId];
  const owned = ownedBy(game, game.playerId);
  const income = incomeOf(game, game.playerId);
  const share = Math.round(worldGdpShare(game, game.playerId) * 1000) / 10;
  const progress = Math.min(1, owned.length / game.target);
  const capital = COUNTRY[player.capital];

  return (
    <div className="app">
      <header className="hud">
        <div className="brand">
          <span className="brand-glyph">◈</span>
          <div>
            <b>جهان‌گشا</b>
            <small>
              {capital.name} · {DIFFICULTY[game.difficulty].label}
            </small>
          </div>
        </div>

        <div className="chips">
          <div className="chip">
            <span>خزانه</span>
            <b>{fa(player.treasury)}</b>
            <em className="gold">+{fa(income)}</em>
          </div>
          <div className="chip">
            <span>نوبت</span>
            <b>{fa(game.turn)}</b>
          </div>
          <div className="chip">
            <span>فرمان</span>
            <span className="ap">
              {Array.from({ length: game.maxAp }, (_, i) => (
                <i key={i} className={i < game.ap ? 'on' : ''} />
              ))}
            </span>
          </div>
          <div className="chip">
            <span>جابجایی</span>
            <b>
              {fa(game.moves)}/{fa(game.maxMoves)}
            </b>
          </div>
          <div className="chip chip-extra">
            <span>سهم اقتصاد</span>
            <b>{fa(share)}٪</b>
          </div>
        </div>

        <div className="progress-box" title={`${owned.length} از ${game.target} سرزمین`}>
          <div className="progress-top">
            <span>تسلط بر جهان</span>
            <b>
              {fa(owned.length)}/{fa(game.target)}
            </b>
          </div>
          <div className="progress-track">
            <span style={{ width: `${progress * 100}%` }} />
          </div>
        </div>

        <div className="hud-actions">
          <button type="button" className="icon-btn" onClick={toggleSound} aria-label="صدا">
            {sound ? '🔊' : '🔇'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={goMenu}>
            منو
          </button>
          <button type="button" className="btn btn-primary" onClick={doEndTurn}>
            پایان نوبت
          </button>
        </div>
      </header>

      <main className="board">
        <div className="mapwrap">
          <WorldMap
            state={game}
            selectedId={selectedId}
            sourceId={sourceId}
            reachable={reachable}
            flash={flash}
            onPick={pick}
          />
        </div>

        <aside className="side">
          <CountryPanel
            state={game}
            selectedId={selectedId}
            sourceId={sourceId}
            onSelectSource={(id) => setSourceId(id)}
            onRecruit={doRecruit}
            onFortify={doFortify}
            onTransfer={(from, to) => setTransferPair({ from, to })}
          />

          <section className="card feed-card">
            <header className="feed-head">
              <h3>گزارش فرماندهی</h3>
              <span className="muted small">{fa(game.log.length)} رویداد</span>
            </header>
            <ul className="feed">
              {game.log.slice(0, 14).map((entry) => (
                <li key={entry.id} className={`feed-item feed-${entry.kind}`}>
                  <span className="feed-turn">{fa(entry.turn)}</span>
                  <span>{entry.text}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </main>

      {targetId && sourceId && (
        <AttackModal
          state={game}
          fromId={sourceId}
          toId={targetId}
          onClose={() => setTargetId(null)}
          onConfirm={doAttack}
        />
      )}

      {transferPair && (
        <TransferModal
          state={game}
          fromId={transferPair.from}
          toId={transferPair.to}
          onClose={() => setTransferPair(null)}
          onConfirm={doTransfer}
        />
      )}

      {banner && <BattleBanner key={banner.key} report={banner.report} />}

      {report && game.status === 'playing' && (
        <TurnReport
          turn={report.turn}
          before={report.before}
          after={report.after}
          entries={report.entries}
          onClose={() => setReport(null)}
        />
      )}

      {game.status !== 'playing' && (
        <EndOverlay
          state={game}
          onRestart={() => {
            setGame(null);
            setScreen('start');
            setSaved(null);
          }}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
