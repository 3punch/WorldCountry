import { COUNTRIES, COUNTRY, distanceKm } from '../data';

export type Difficulty = 'easy' | 'normal' | 'hard';
export type FactionId = string;
export type LogKind = 'attack' | 'capture' | 'loss' | 'event' | 'info';

export interface TerritoryState {
  owner: FactionId | null;
  troops: number;
  fort: number;
}

export interface FactionState {
  id: FactionId;
  name: string;
  color: string;
  capital: string;
  treasury: number;
  isPlayer: boolean;
  alive: boolean;
}

export interface LogEntry {
  id: number;
  turn: number;
  kind: LogKind;
  text: string;
}

export interface GameState {
  version: number;
  turn: number;
  ap: number;
  maxAp: number;
  /** Free troop redeployments between own territories, refilled every turn. */
  moves: number;
  maxMoves: number;
  target: number;
  difficulty: Difficulty;
  playerId: FactionId;
  factions: Record<FactionId, FactionState>;
  territories: Record<string, TerritoryState>;
  log: LogEntry[];
  logSeq: number;
  status: 'playing' | 'won' | 'lost';
  stats: { attacks: number; captures: number; lost: number };
}

export const PLAYER_COLOR = '#22d3ee';

export const DIFFICULTY: Record<
  Difficulty,
  { label: string; note: string; ap: number; rivals: number; target: number; rivalTreasury: number }
> = {
  easy: { label: 'آسان', note: '۳ رقیب · ۴ فرمان در نوبت', ap: 4, rivals: 3, target: 12, rivalTreasury: 25 },
  normal: { label: 'متوسط', note: '۵ رقیب · ۳ فرمان در نوبت', ap: 3, rivals: 5, target: 18, rivalTreasury: 45 },
  hard: { label: 'سخت', note: '۷ رقیب · ۳ فرمان در نوبت', ap: 3, rivals: 7, target: 26, rivalTreasury: 70 },
};

const AI_COLORS = ['#f43f5e', '#a855f7', '#f59e0b', '#3b82f6', '#ec4899', '#84cc16', '#fb923c'];

export const RECRUIT_COST = 5;
export const FORTIFY_COST = 45;
export const NAVAL_COST = 25;
export const NAVAL_RANGE = 4500;
export const MAX_FORT = 3;
export const BASE_INCOME = 4;
/** Troops that must always stay behind in the territory an attack starts from. */
export const HOME_GARRISON = 2;

export interface AttackReport {
  captured: boolean;
  survivors: number;
  attackerLoss: number;
  defenderLoss: number;
  via: 'land' | 'sea';
  targetOwner: FactionId | null;
  targetName: string;
  /** Treasury looted on a successful capture. */
  plunder: number;
  /** Name of the rival empire whose capital was just taken. */
  capitalOf: string | null;
}

export const MAX_MOVES = 2;
/** Looting multiplier on the captured country's per-turn income. */
export const PLUNDER_RATE = 1.5;

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Big countries are harder to hold on to: rough terrain stands in for mountains and deserts. */
export function terrainMultiplier(id: string): number {
  const a = COUNTRY[id].area;
  if (a >= 3_000_000) return 1.35;
  if (a >= 1_000_000) return 1.2;
  if (a >= 300_000) return 1.1;
  return 1;
}

export function defenseOf(state: GameState, id: string): number {
  const t = state.territories[id];
  return t.troops * terrainMultiplier(id) * (1 + 0.15 * t.fort);
}

export function ownedBy(state: GameState, faction: FactionId): string[] {
  return Object.keys(state.territories).filter((id) => state.territories[id].owner === faction);
}

export function incomeOf(state: GameState, faction: FactionId): number {
  return (
    BASE_INCOME +
    ownedBy(state, faction).reduce((sum, id) => sum + COUNTRY[id].income, 0)
  );
}

export function armyOf(state: GameState, faction: FactionId): number {
  return ownedBy(state, faction).reduce((sum, id) => sum + state.territories[id].troops, 0);
}

export function gdpOf(state: GameState, faction: FactionId): number {
  return ownedBy(state, faction).reduce((sum, id) => sum + COUNTRY[id].gdp, 0);
}

export function populationOf(state: GameState, faction: FactionId): number {
  return ownedBy(state, faction).reduce((sum, id) => sum + COUNTRY[id].population, 0);
}

export function worldGdpShare(state: GameState, faction: FactionId): number {
  return gdpOf(state, faction) / COUNTRIES.reduce((s, c) => s + c.gdp, 0);
}

export function createGame(playerId: string, difficulty: Difficulty): GameState {
  const conf = DIFFICULTY[difficulty];
  const territories: Record<string, TerritoryState> = {};
  for (const c of COUNTRIES) territories[c.id] = { owner: null, troops: c.garrison, fort: 0 };

  const factions: Record<FactionId, FactionState> = {};

  territories[playerId] = {
    owner: 'player',
    troops: Math.round(COUNTRY[playerId].garrison * 1.8) + 4,
    fort: 0,
  };
  factions.player = {
    id: 'player',
    name: 'امپراتوری تو',
    color: PLAYER_COLOR,
    capital: playerId,
    treasury: 80 + COUNTRY[playerId].income,
    isPlayer: true,
    alive: true,
  };

  const rivals = COUNTRIES.filter((c) => c.id !== playerId).slice(0, conf.rivals);
  rivals.forEach((c, i) => {
    const id = `ai${i + 1}`;
    territories[c.id] = { owner: id, troops: Math.round(c.garrison * 1.5), fort: 0 };
    factions[id] = {
      id,
      name: c.name,
      color: AI_COLORS[i % AI_COLORS.length],
      capital: c.id,
      treasury: conf.rivalTreasury,
      isPlayer: false,
      alive: true,
    };
  });

  const state: GameState = {
    version: 1,
    turn: 1,
    ap: conf.ap,
    maxAp: conf.ap,
    moves: MAX_MOVES,
    maxMoves: MAX_MOVES,
    target: conf.target,
    difficulty,
    playerId: 'player',
    factions,
    territories,
    log: [],
    logSeq: 1,
    status: 'playing',
    stats: { attacks: 0, captures: 0, lost: 0 },
  };

  pushLog(
    state,
    'info',
    `فرماندهی ${COUNTRY[playerId].name} را در دست گرفتی. ${conf.target} سرزمین برای تسلط بر جهان لازم است.`,
  );
  return state;
}

function pushLog(state: GameState, kind: LogKind, text: string) {
  state.log.unshift({ id: state.logSeq++, turn: state.turn, kind, text });
  if (state.log.length > 70) state.log.length = 70;
}

/** 'land' when the two countries share a border, 'sea' when a naval invasion is possible. */
export function reachBetween(fromId: string, toId: string): 'land' | 'sea' | null {
  const from = COUNTRY[fromId];
  const to = COUNTRY[toId];
  if (!from || !to) return null;
  if (from.borders.includes(toId) || to.borders.includes(fromId)) return 'land';
  if (from.landlocked || to.landlocked) return null;
  if (distanceKm(from, to) > NAVAL_RANGE) return null;
  return 'sea';
}

export const SEA_PENALTY = 0.85;

export function attackOdds(
  state: GameState,
  fromId: string,
  toId: string,
  commit: number,
): { chance: number; attack: number; defense: number; naval: boolean } {
  const naval = reachBetween(fromId, toId) === 'sea';
  const attack = commit * (naval ? SEA_PENALTY : 1);
  const defense = defenseOf(state, toId);
  const ratio = attack / Math.max(1, defense);
  return {
    chance: clamp(0.5 + 0.45 * Math.log2(ratio), 0.04, 0.96),
    attack,
    defense,
    naval,
  };
}

export interface AttackCheck {
  ok: boolean;
  reason?: string;
  via?: 'land' | 'sea';
  cost?: number;
}

export function canAttack(state: GameState, fromId: string, toId: string): AttackCheck {
  const from = state.territories[fromId];
  const to = state.territories[toId];
  if (!from || !to) return { ok: false, reason: 'سرزمین نامعتبر' };
  if (from.owner !== state.playerId) return { ok: false, reason: 'این سرزمین مال تو نیست' };
  if (to.owner === state.playerId) return { ok: false, reason: 'این سرزمین خودت است' };
  if (state.ap <= 0) return { ok: false, reason: 'فرمانی باقی نمانده' };
  const via = reachBetween(fromId, toId);
  if (!via) return { ok: false, reason: 'دسترسی زمینی یا دریایی وجود ندارد' };
  if (from.troops <= HOME_GARRISON) return { ok: false, reason: 'نیروی کافی در این سرزمین نیست' };
  const cost = via === 'sea' ? NAVAL_COST : 0;
  const player = state.factions[state.playerId];
  if (player.treasury < cost) return { ok: false, reason: 'خزانه برای عملیات دریایی کافی نیست' };
  return { ok: true, via, cost };
}

/** Core battle resolution — does not touch the action points. */
function resolveBattle(
  state: GameState,
  fromId: string,
  toId: string,
  commit: number,
  via: 'land' | 'sea',
): AttackReport {
  const target = state.territories[toId];
  const targetOwner = target.owner;
  const defense = defenseOf(state, toId);

  const atkRoll = commit * (via === 'sea' ? SEA_PENALTY : 1) * rand(0.85, 1.15);
  const defRoll = defense * rand(0.9, 1.1);
  const chance = clamp(0.5 + 0.45 * Math.log2(Math.max(0.01, atkRoll / Math.max(1, defRoll))), 0, 1);
  const captured = Math.random() < chance;

  const source = state.territories[fromId];
  source.troops = Math.max(1, source.troops - commit);

  let survivors = 0;
  let defenderLoss = 0;

  if (captured) {
    const margin = (atkRoll - defRoll) / Math.max(atkRoll, defRoll);
    survivors = Math.max(1, Math.round(commit * (0.45 + 0.45 * margin)));
    defenderLoss = target.troops;
    target.owner = source.owner;
    target.troops = survivors;
    target.fort = Math.max(0, target.fort - 1);
  } else {
    defenderLoss = Math.max(1, Math.round(target.troops * rand(0.22, 0.4)));
    target.troops = Math.max(1, target.troops - defenderLoss);
  }

  return {
    captured,
    survivors,
    attackerLoss: commit - survivors,
    defenderLoss,
    via,
    targetOwner,
    targetName: COUNTRY[toId].name,
    plunder: 0,
    capitalOf: null,
  };
}

/** Smallest force with a comfortable (~80%) win chance, or everything available. */
export function suggestedCommit(state: GameState, fromId: string, toId: string): number {
  const max = Math.max(1, state.territories[fromId].troops - HOME_GARRISON);
  for (let n = 1; n <= max; n++) {
    if (attackOdds(state, fromId, toId, n).chance >= 0.8) return n;
  }
  return max;
}

/** The player's territory with the best shot at the target, so a single tap can start an attack. */
export function bestSource(state: GameState, toId: string): string | null {
  let best: string | null = null;
  let bestChance = -1;
  for (const id of ownedBy(state, state.playerId)) {
    if (!canAttack(state, id, toId).ok) continue;
    const commit = state.territories[id].troops - HOME_GARRISON;
    const { chance } = attackOdds(state, id, toId, commit);
    if (chance > bestChance) {
      bestChance = chance;
      best = id;
    }
  }
  return best;
}

export function canTransfer(state: GameState, fromId: string, toId: string): AttackCheck {
  const from = state.territories[fromId];
  const to = state.territories[toId];
  if (!from || !to || fromId === toId) return { ok: false, reason: 'سرزمین نامعتبر' };
  if (from.owner !== state.playerId || to.owner !== state.playerId)
    return { ok: false, reason: 'جابجایی فقط بین سرزمین‌های خودت ممکن است' };
  if (state.moves <= 0) return { ok: false, reason: 'جابجایی‌های این نوبت تمام شده' };
  if (from.troops <= 1) return { ok: false, reason: 'نیرویی برای جابجایی نیست' };
  const via = reachBetween(fromId, toId);
  if (!via) return { ok: false, reason: 'این دو سرزمین به هم راه ندارند' };
  return { ok: true, via };
}

export function transfer(
  state: GameState,
  fromId: string,
  toId: string,
  count: number,
): { state: GameState } | { error: string } {
  const check = canTransfer(state, fromId, toId);
  if (!check.ok) return { error: check.reason ?? 'جابجایی ممکن نیست' };
  const n = Math.min(Math.floor(count), state.territories[fromId].troops - 1);
  if (n < 1) return { error: 'تعداد نامعتبر' };
  const next = clone(state);
  next.territories[fromId].troops -= n;
  next.territories[toId].troops += n;
  next.moves -= 1;
  return { state: next };
}

export function attack(
  state: GameState,
  fromId: string,
  toId: string,
  commit: number,
): { state: GameState; report: AttackReport } | { error: string } {
  const check = canAttack(state, fromId, toId);
  if (!check.ok) return { error: check.reason ?? 'حمله ممکن نیست' };

  const next = clone(state);
  const player = next.factions[next.playerId];
  const source = next.territories[fromId];
  const troops = Math.min(commit, source.troops - HOME_GARRISON);
  if (troops < 1) return { error: 'نیروی کافی نیست' };
  if (check.cost) player.treasury -= check.cost;

  next.ap -= 1;
  next.stats.attacks += 1;

  const report = resolveBattle(next, fromId, toId, troops, check.via!);
  const fromName = COUNTRY[fromId].name;

  if (report.captured) {
    next.stats.captures += 1;
    report.plunder = Math.round(COUNTRY[toId].income * PLUNDER_RATE);
    pushLog(
      next,
      'capture',
      `${report.targetName} فتح شد — از ${fromName} با ${report.survivors} لشکر. غنیمت: ${report.plunder}`,
    );
    // an annexed empire may fall entirely
    if (report.targetOwner && report.targetOwner !== next.playerId) {
      const rival = next.factions[report.targetOwner];
      if (rival && rival.capital === toId) {
        // Taking a capital seizes half the rival treasury and shakes every garrison it still holds.
        const seized = Math.floor(rival.treasury / 2);
        rival.treasury -= seized;
        report.plunder += seized;
        report.capitalOf = rival.name;
        for (const id of ownedBy(next, rival.id)) {
          const t = next.territories[id];
          t.troops = Math.max(1, Math.round(t.troops * 0.75));
        }
        pushLog(next, 'capture', `پایتخت ${rival.name} سقوط کرد! ${seized} اعتبار از خزانه‌اش ضبط شد.`);
      }
      if (rival && ownedBy(next, rival.id).length === 0) {
        rival.alive = false;
        pushLog(next, 'capture', `امپراتوری ${rival.name} از نقشه پاک شد.`);
      }
    }
    player.treasury += report.plunder;
  } else {
    pushLog(
      next,
      'loss',
      `حمله به ${report.targetName} شکست خورد — ${report.attackerLoss} لشکر از دست رفت.`,
    );
  }

  return { state: finishMutation(next), report };
}

export function recruit(
  state: GameState,
  territoryId: string,
  count: number,
): { state: GameState } | { error: string } {
  const t = state.territories[territoryId];
  if (!t || t.owner !== state.playerId) return { error: 'این سرزمین مال تو نیست' };
  const player = state.factions[state.playerId];
  const n = Math.max(0, Math.floor(count));
  const cost = n * RECRUIT_COST;
  if (n === 0) return { error: 'تعداد نامعتبر' };
  if (cost > player.treasury) return { error: 'خزانه کافی نیست' };

  const next = clone(state);
  next.factions[next.playerId].treasury -= cost;
  next.territories[territoryId].troops += n;
  return { state: next };
}

export function fortify(
  state: GameState,
  territoryId: string,
): { state: GameState } | { error: string } {
  const t = state.territories[territoryId];
  if (!t || t.owner !== state.playerId) return { error: 'این سرزمین مال تو نیست' };
  if (t.fort >= MAX_FORT) return { error: 'این سرزمین در بالاترین استحکام است' };
  const player = state.factions[state.playerId];
  if (player.treasury < FORTIFY_COST) return { error: 'خزانه کافی نیست' };
  const next = clone(state);
  next.factions[next.playerId].treasury -= FORTIFY_COST;
  next.territories[territoryId].fort += 1;
  return { state: next };
}

function finishMutation(state: GameState): GameState {
  const playerTerritories = ownedBy(state, state.playerId);
  if (playerTerritories.length === 0) {
    state.status = 'lost';
  } else if (playerTerritories.length >= state.target) {
    state.status = 'won';
  }
  return state;
}

const EVENTS: {
  id: string;
  apply: (state: GameState) => string | null;
}[] = [
  {
    id: 'boom',
    apply: (state) => {
      const gain = 25 + Math.round(incomeOf(state, state.playerId) * 0.6);
      state.factions[state.playerId].treasury += gain;
      return `رونق اقتصادی: ${gain} اعتبار به خزانه اضافه شد.`;
    },
  },
  {
    id: 'revolt',
    apply: (state) => {
      const owned = ownedBy(state, state.playerId);
      if (owned.length < 2) return null;
      const id = owned[Math.floor(Math.random() * owned.length)];
      const t = state.territories[id];
      const lost = Math.max(1, Math.round(t.troops * 0.25));
      t.troops = Math.max(1, t.troops - lost);
      return `شورش در ${COUNTRY[id].name}: ${lost} لشکر پراکنده شد.`;
    },
  },
  {
    id: 'aid',
    apply: (state) => {
      const capital = state.factions[state.playerId].capital;
      const t = state.territories[capital];
      if (!t || t.owner !== state.playerId) return null;
      t.troops += 8;
      return `کمک نظامی: ۸ لشکر به پایتخت رسید.`;
    },
  },
  {
    id: 'embargo',
    apply: (state) => {
      const player = state.factions[state.playerId];
      const loss = Math.min(player.treasury, 20 + Math.round(incomeOf(state, state.playerId) * 0.4));
      player.treasury -= loss;
      return `تحریم اقتصادی: ${loss} اعتبار از دست رفت.`;
    },
  },
];

function aiTurn(state: GameState, factionId: FactionId) {
  const faction = state.factions[factionId];
  if (!faction.alive) return;

  faction.treasury += incomeOf(state, factionId);

  const owned = ownedBy(state, factionId);
  if (owned.length === 0) {
    faction.alive = false;
    return;
  }

  // Spend most of the treasury on troops, weighted towards the frontier.
  const budget = Math.floor(faction.treasury * 0.5);
  let spent = 0;
  const frontier = owned
    .map((id) => ({
      id,
      exposure: state.territories[id].troops,
      threat: COUNTRY[id].borders.filter(
        (b) => state.territories[b] && state.territories[b].owner !== factionId,
      ).length,
    }))
    .sort((a, b) => b.threat - a.threat || a.exposure - b.exposure);

  const maxAttacks = state.difficulty === 'easy' ? 1 : 2;
  const playerSize = ownedBy(state, state.playerId).length;
  let attacks = 0;

  // Recruit first so the attacks below have something to work with.
  for (const spot of frontier) {
    const room = Math.floor((budget - spent) / RECRUIT_COST);
    if (room <= 0) break;
    const buy = Math.min(room, Math.ceil(3 + incomeOf(state, factionId) / 8));
    if (buy <= 0) break;
    state.territories[spot.id].troops += buy;
    spent += buy * RECRUIT_COST;
  }
  // Fortify the most exposed border when there is spare treasury.
  if (faction.treasury - spent >= FORTIFY_COST * 2) {
    const spot = frontier.find((s) => s.threat > 0 && state.territories[s.id].fort < MAX_FORT);
    if (spot) {
      state.territories[spot.id].fort += 1;
      spent += FORTIFY_COST;
    }
  }
  faction.treasury -= spent;

  while (attacks < maxAttacks) {
    const candidates: { from: string; to: string; ratio: number }[] = [];
    for (const fromId of ownedBy(state, factionId)) {
      const source = state.territories[fromId];
      if (source.troops <= HOME_GARRISON + 2) continue;
      for (const toId of COUNTRY[fromId].borders) {
        const target = state.territories[toId];
        if (!target || target.owner === factionId) continue;
        const defense = defenseOf(state, toId);
        const commit = Math.min(source.troops - HOME_GARRISON, Math.ceil(defense * 2));
        if (commit < 3) continue;
        const ratio = commit / Math.max(1, defense);
        if (ratio > 1.45) {
          // The AI prefers to hit the player, and gangs up harder as the player's empire grows.
          const bonus = target.owner === state.playerId ? 1.15 + Math.min(0.4, playerSize * 0.02) : 1;
          candidates.push({ from: fromId, to: toId, ratio: ratio * bonus });
        }
      }
    }
    if (!candidates.length) break;
    candidates.sort((a, b) => b.ratio - a.ratio);
    const pick = candidates[0];
    const defense = defenseOf(state, pick.to);
    const commit = Math.min(
      state.territories[pick.from].troops - HOME_GARRISON,
      Math.max(4, Math.ceil(defense * 2)),
    );
    const targetOwner = state.territories[pick.to].owner;
    const report = resolveBattle(state, pick.from, pick.to, commit, 'land');
    attacks += 1;

    const isPlayerTarget = targetOwner === state.playerId;
    if (isPlayerTarget) {
      if (report.captured) {
        state.stats.lost += 1;
        pushLog(
          state,
          'loss',
          `${faction.name} سرزمین ${report.targetName} را از تو گرفت.`,
        );
      } else {
        pushLog(state, 'attack', `حمله‌ی ${faction.name} به ${report.targetName} دفع شد.`);
      }
    } else if (report.captured && COUNTRY[pick.to].power >= 28) {
      pushLog(
        state,
        'attack',
        faction.name === report.targetName
          ? `${faction.name} پایتخت خودش را بازپس گرفت.`
          : `${faction.name} ${report.targetName} را تصرف کرد.`,
      );
    }
    if (report.captured && targetOwner && targetOwner !== factionId) {
      const victim = state.factions[targetOwner];
      if (victim && !victim.isPlayer && ownedBy(state, victim.id).length === 0) {
        victim.alive = false;
      }
    }
    if (state.status !== 'playing') return;
  }
}

export function endTurn(state: GameState): GameState {
  let next = clone(state);

  for (const id of Object.keys(next.factions)) {
    if (id === next.playerId) continue;
    aiTurn(next, id);
    if (ownedBy(next, next.playerId).length === 0) {
      next.status = 'lost';
      return next;
    }
  }

  next.turn += 1;
  next.ap = next.maxAp;
  next.moves = next.maxMoves;
  const player = next.factions[next.playerId];
  const income = incomeOf(next, next.playerId);
  player.treasury += income;

  if (Math.random() < 0.34) {
    const event = EVENTS[Math.floor(Math.random() * EVENTS.length)];
    const message = event.apply(next);
    if (message) pushLog(next, 'event', message);
  }

  return finishMutation(next);
}

export function scoreOf(state: GameState): number {
  const owned = ownedBy(state, state.playerId);
  const gdp = gdpOf(state, state.playerId);
  return Math.round(owned.length * 100 + Math.sqrt(gdp / 1e9) * 3 + state.stats.captures * 10);
}

const SAVE_KEY = 'jahangosha.save.v1';

export function saveGame(state: GameState) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* storage may be unavailable */
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (parsed?.version !== 1 || !parsed.territories) return null;
    // saves from before troop redeployment existed
    if (typeof parsed.maxMoves !== 'number') parsed.maxMoves = MAX_MOVES;
    if (typeof parsed.moves !== 'number') parsed.moves = parsed.maxMoves;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}
