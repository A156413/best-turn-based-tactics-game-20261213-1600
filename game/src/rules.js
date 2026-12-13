// rules.js — movement, weapon reach, and the damage forecast. Pure functions
// over the battle state, shared by the player interface and the enemy AI so
// both sides fight by exactly the same arithmetic the forecast panel shows.

import { COLS, ROWS, terrainAt, terrainCharAt } from './maps.js';

export const key = (x, y) => x + ',' + y;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Allies may be passed through, foes block,
// and nobody may stop on an occupied tile.
export function reachableTiles(state, unit) {
  const { chapter, units } = state;
  const best = new Map();
  const cameFrom = new Map();
  const startKey = key(unit.x, unit.y);
  best.set(startKey, 0);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > best.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const terrain = terrainAt(chapter, nx, ny);
      if (!terrain.passable) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terrain.moveCost;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (best.has(k) && best.get(k) <= cost) continue;
      best.set(k, cost);
      cameFrom.set(k, key(cur.x, cur.y));
      frontier.push({ x: nx, y: ny, cost });
    }
  }
  const tiles = new Map();
  for (const [k, cost] of best) {
    const [x, y] = k.split(',').map(Number);
    const occupant = unitAt(units, x, y);
    if (occupant && occupant !== unit) continue;
    tiles.set(k, { x, y, cost });
  }
  return { tiles, cameFrom };
}

export function pathTo(reach, unit, tx, ty) {
  const path = [];
  let k = key(tx, ty);
  const startKey = key(unit.x, unit.y);
  if (!reach.tiles.has(k)) return path;
  while (k !== startKey) {
    const [x, y] = k.split(',').map(Number);
    path.unshift({ x, y });
    k = reach.cameFrom.get(k);
    if (!k) return [];
  }
  return path;
}

// Weapon reach from a tile. A hill stretches bows and staves by one.
export function attackRangeFrom(state, unit, x, y) {
  const onHill = terrainCharAt(state.chapter, x, y) === 'H';
  const maxRange = unit.maxRange + (onHill && unit.ranged ? 1 : 0);
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const d = manhattan(x, y, tx, ty);
      if (d >= unit.minRange && d <= maxRange) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

export function canAttackFrom(state, unit, x, y, target) {
  const onHill = terrainCharAt(state.chapter, x, y) === 'H';
  const maxRange = unit.maxRange + (onHill && unit.ranged ? 1 : 0);
  const d = manhattan(x, y, target.x, target.y);
  return d >= unit.minRange && d <= maxRange;
}

// Allies standing beside the defender turn a fair fight into a flank.
export function flankCount(state, attacker, defender) {
  return state.units.filter((u) =>
    u.alive && u.side === attacker.side && u.id !== attacker.id &&
    manhattan(u.x, u.y, defender.x, defender.y) === 1).length;
}

export function effectiveAttack(unit) {
  return unit.atk - (unit.curseRounds > 0 ? 4 : 0);
}
export function effectiveDefense(state, unit) {
  const terrain = terrainAt(state.chapter, unit.x, unit.y);
  return unit.def + terrain.defense + (unit.shieldRounds > 0 ? 4 : 0);
}

// The one source of truth for a strike: the forecast panel prints this,
// the resolution rolls against it, and the AI scores with it.
export function forecastStrike(state, attacker, defender, options = {}) {
  const terrain = terrainAt(state.chapter, defender.x, defender.y);
  const flanks = flankCount(state, attacker, defender);
  const attackerTerrain = terrainCharAt(state.chapter, attacker.x, attacker.y);
  const heightBonus = attackerTerrain === 'H' && terrainCharAt(state.chapter, defender.x, defender.y) !== 'H' ? 1 : 0;
  const pierces = options.piercesTerrain === true;
  const defense = defender.def
    + (pierces ? 0 : terrain.defense)
    + (defender.shieldRounds > 0 ? 4 : 0);
  const damage = Math.max(1,
    effectiveAttack(attacker) + (options.bonusDamage || 0) + flanks * 2 + heightBonus - defense);
  const distance = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  let hitChance = 92 - terrain.evade + flanks * 8 + heightBonus * 5;
  if (attacker.ranged && distance >= 3) hitChance -= (distance - 2) * 6;
  hitChance = Math.max(35, Math.min(100, hitChance));
  const critChance = 10 + flanks * 5;
  const reasons = [];
  if (terrain.evade > 0) reasons.push(`${terrain.name} cover: −${terrain.evade}% to hit`);
  if (!pierces && terrain.defense > 0) reasons.push(`${terrain.name}: +${terrain.defense} defense`);
  if (pierces && terrain.defense > 0) reasons.push('Pierces terrain defense');
  if (flanks > 0) reasons.push(`Flanked by ${flanks} ${flanks === 1 ? 'ally' : 'allies'}: +${flanks * 2} dmg, +${flanks * 8}% hit`);
  if (heightBonus) reasons.push('High ground: +1 dmg, +5% hit');
  if (defender.shieldRounds > 0) reasons.push('Shielded: +4 defense');
  if (attacker.curseRounds > 0) reasons.push('Cursed: −4 attack');
  if (attacker.ranged && distance >= 3) reasons.push('Long shot: −' + (distance - 2) * 6 + '% to hit');
  return { damage, hitChance, critChance, flanks, reasons,
           kills: damage >= defender.hp, expected: damage * hitChance / 100 };
}

// What the defender would do back, if it survives and can reach.
export function forecastCounter(state, attacker, defender) {
  if (!canAttackFrom(state, defender, defender.x, defender.y, attacker)) return null;
  const strike = forecastStrike(state, defender, attacker);
  return { ...strike, kills: strike.damage >= attacker.hp };
}

export function abilityTargets(state, unit) {
  const ability = unit.ability;
  const tiles = [];
  if (ability.target === 'self' || ability.target === 'none') return tiles;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = manhattan(unit.x, unit.y, x, y);
      if (d < ability.minRange || d > ability.maxRange) continue;
      const occupant = unitAt(state.units, x, y);
      if (ability.target === 'foe' && occupant && occupant.side !== unit.side) tiles.push({ x, y });
      else if (ability.target === 'ally' && occupant && occupant.side === unit.side) tiles.push({ x, y });
      else if (ability.target === 'tile') tiles.push({ x, y });
    }
  }
  return tiles;
}

export function novaTiles(cx, cy) {
  return [{ x: cx, y: cy }, { x: cx + 1, y: cy }, { x: cx - 1, y: cy },
          { x: cx, y: cy + 1 }, { x: cx, y: cy - 1 }]
    .filter((t) => inBounds(t.x, t.y));
}
