// ai.js — how a foe spends its activation. It weighs every tile it can reach
// and every strike it could make from there, using the same forecast math the
// player sees: expected damage, a kill, a soft target, terrain cover, and
// the counterattack it would eat. With no strike available it advances on
// the nearest banner-bearer, preferring cover on the way.

import { terrainAt } from './maps.js';
import {
  canAttackFrom, forecastStrike, forecastCounter, manhattan,
  reachableTiles, unitAt,
} from './rules.js';

function exposureAt(state, unit, x, y) {
  // Banner-bearers who could hit this tile next activation.
  let danger = 0;
  for (const foe of state.units) {
    if (!foe.alive || foe.side === unit.side) continue;
    const reach = foe.move + foe.maxRange;
    if (manhattan(x, y, foe.x, foe.y) <= reach) danger += foe.atk * 0.55;
  }
  return danger;
}

export function planEnemyActivation(state, unit) {
  const reach = reachableTiles(state, unit);
  const targets = state.units.filter((u) => u.alive && u.side !== unit.side);
  let best = null;

  const consider = (plan) => {
    if (!best || plan.score > best.score) best = plan;
  };

  for (const tile of reach.tiles.values()) {
    const terrain = terrainAt(state.chapter, tile.x, tile.y);
    const cover = terrain.defense * 2.2 + terrain.evade * 0.09;
    const danger = exposureAt(state, unit, tile.x, tile.y);
    const ghost = { ...unit, x: tile.x, y: tile.y };

    for (const target of targets) {
      if (!canAttackFrom(state, unit, tile.x, tile.y, target)) continue;
      const strike = forecastStrike(state, ghost, target);
      const counter = forecastCounter(state, ghost, target);
      let score = strike.expected * 2.4 + cover - danger * 0.35;
      if (strike.kills) score += 46 + target.atk;          // finish them
      score += (1 - target.hp / target.maxHp) * 12;         // hunt the wounded
      if (target.kind === 'cleric' || target.kind === 'mage') score += 7;
      if (counter) score -= counter.expected * 1.5;
      if (counter && counter.kills) score -= 30;            // suicidal trades
      consider({ type: 'attack', moveTo: tile, target, score, reach });
    }

    // No strike from here: close the distance, but end in cover if possible.
    const nearest = Math.min(...targets.map((t) => manhattan(tile.x, tile.y, t.x, t.y)));
    const advanceScore = -nearest * 3.1 + cover - danger * 0.22 + tile.cost * 0.15;
    consider({ type: 'advance', moveTo: tile, target: null, score: advanceScore, reach });
  }

  // The hexer would rather curse a healthy, hard-hitting banner-bearer
  // than trade bolts she cannot win.
  if (unit.ability.id === 'curse' && unit.abilityCooldown === 0) {
    const juicy = targets
      .filter((t) => t.curseRounds === 0 && manhattan(unit.x, unit.y, t.x, t.y) <= 3)
      .sort((a, b) => b.atk - a.atk)[0];
    if (juicy && juicy.atk >= 11 && (!best || best.type === 'advance')) {
      return { type: 'curse', moveTo: { x: unit.x, y: unit.y, cost: 0 }, target: juicy, score: 20, reach };
    }
  }
  // Brutes and the warlord slam when the splash would catch a second victim.
  if (best && best.type === 'attack' && unit.ability.id === 'slam' && unit.abilityCooldown === 0) {
    const splashVictims = state.units.filter((u) =>
      u.alive && u.side !== unit.side && u !== best.target &&
      manhattan(u.x, u.y, best.target.x, best.target.y) === 1).length;
    if (splashVictims > 0) best.type = 'slam';
  }
  if (best && !unitAt(state.units, best.moveTo.x, best.moveTo.y)) {
    // destination is free; nothing to fix
  }
  return best;
}
