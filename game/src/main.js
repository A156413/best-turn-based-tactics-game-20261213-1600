// main.js — Ember Banner's battle director: campaign flow, the initiative
// turn order, player orders (move, attack, ability, wait), combat resolution
// with animation, the HUD, keyboard + mouse input, and staged screenshot
// scenes (?shot=cover|nova|enemy|victory) that pose real battle states.

import { CHAPTERS, COLS, ROWS, TILE, terrainAt, terrainCharAt } from './maps.js';
import { makeUnit, resetUnitIds } from './units.js';
import {
  abilityTargets, attackRangeFrom, canAttackFrom, forecastCounter,
  forecastStrike, inBounds, key, manhattan, novaTiles, pathTo,
  reachableTiles, unitAt,
} from './rules.js';
import { planEnemyActivation } from './ai.js';
import { drawBoard } from './render.js';
import { setSoundEnabled, sfx, soundEnabled } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const el = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Seeded dice so a chapter plays out the same for every commander who
// makes the same choices; the forecast always shows the odds first.
let diceState = 20261214;
function roll() {
  diceState |= 0; diceState = (diceState + 0x6D2B79F5) | 0;
  let t = Math.imul(diceState ^ (diceState >>> 15), 1 | diceState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const state = {
  chapter: CHAPTERS[0], chapterIndex: 0, units: [],
  round: 1, roundOrder: [], activeId: null, phase: 'title',
  cursor: { x: 2, y: 4 }, hover: null,
  reach: null, attackTiles: [], showFullRange: false, dangerTiles: null,
  abilityMode: false, abilityTiles: [], novaPreview: [],
  pathPreview: [], forecastTargetId: null, forecastFrom: null,
  inspectId: null, effects: [], floaters: [], shake: 0, busy: false,
  log: [], movedFrom: null,
  stats: { foesFelled: 0, damageDealt: 0, roundsPlayed: 0, chaptersWon: 0 },
};

const activeUnit = () => state.units.find((u) => u.id === state.activeId) || null;
const allies = () => state.units.filter((u) => u.side === 'ally');
const foes = () => state.units.filter((u) => u.side === 'foe');
const livingAllies = () => allies().filter((u) => u.alive);
const livingFoes = () => foes().filter((u) => u.alive);
const nameOf = (u) => `<span class="log-${u.side}">${u.name}</span>`;

function addLog(html) {
  state.log.push(html);
  if (state.log.length > 40) state.log.shift();
  el('battle-log').innerHTML = state.log.slice(-9).map((line) => `<li>${line}</li>`).join('');
  trimBattleLog();
}

// Drop oldest lines until the log fits its card without a half-clipped row.
function trimBattleLog() {
  const log = el('battle-log');
  const fits = () => [...log.children]
    .reduce((sum, child) => sum + child.offsetHeight, 0) <= log.clientHeight + 2;
  while (log.children.length > 1 && !fits()) {
    log.removeChild(log.firstChild);
  }
}

// ---------------------------------------------------------------- campaign

function startCampaign() {
  state.stats = { foesFelled: 0, damageDealt: 0, roundsPlayed: 0, chaptersWon: 0 };
  startChapter(0, { showIntro: true });
}

function startChapter(index, options = {}) {
  resetUnitIds();
  state.chapterIndex = index;
  state.chapter = CHAPTERS[index];
  state.units = [
    ...state.chapter.party.map((p) => makeUnit(p.kind, p.x, p.y, index, 0)),
    ...state.chapter.foes.map((f, i) => makeUnit(f.kind, f.x, f.y, index, i)),
  ];
  // Banner-bearers grow between chapters: +1 attack, +4 HP per chapter won.
  for (const ally of allies()) {
    ally.atk += index;
    ally.maxHp += index * 4;
    ally.hp = ally.maxHp;
  }
  state.round = 1;
  state.log = [];
  state.effects = [];
  state.floaters = [];
  state.busy = false;
  state.abilityMode = false;
  state.dangerTiles = null;
  buildRoundOrder();
  addLog(`<b>${state.chapter.name}.</b> ${state.chapter.objective}`);
  if (options.showIntro) {
    state.phase = 'intro';
    state.activeId = state.roundOrder[0];
    refreshOverlays();
    updateHud();
    showChapterIntro();
  }
}

function buildRoundOrder() {
  state.roundOrder = state.units
    .filter((u) => u.alive)
    .sort((a, b) => (b.speed - a.speed) || (a.side === b.side ? a.id - b.id : a.side === 'ally' ? -1 : 1))
    .map((u) => u.id);
  for (const u of state.units) u.acted = false;
}

function showTitle() {
  state.phase = 'title';
  showOverlay(`
    <h2>EMBER <span class="accent">BANNER</span></h2>
    <p>Five banner-bearers. Three chapters. One bridge, one ambush, and a
    warlord who has never lost a fair fight — so do not give him one.
    Flank, take the high ground, read the forecast, and rout every foe.</p>
    <p class="roster-line"><b>Maren</b> the Knight &middot; <b>Tobin</b> the Cavalier &middot;
    <b>Wren</b> the Archer &middot; <b>Ilya</b> the Ember Mage &middot; <b>Sera</b> the Cleric</p>
    <button class="big-btn" id="overlay-main-btn" type="button">Raise the Banner</button>
    <p class="roster-line">Mouse or keyboard &middot; every strike is forecast before you commit</p>`);
  el('overlay-main-btn').addEventListener('click', () => { sfx.turn(); startCampaign(); });
}

function showChapterIntro() {
  showOverlay(`
    <h2>${state.chapter.shortName.toUpperCase()}</h2>
    <p><b>${state.chapter.name.split('—')[1].trim()}</b></p>
    <p>${state.chapter.intro}</p>
    <p class="roster-line">Objective: ${state.chapter.objective}</p>
    <button class="big-btn" id="overlay-main-btn" type="button">Begin the Battle</button>`);
  el('overlay-main-btn').addEventListener('click', () => {
    hideOverlay(); sfx.turn(); nextActivation();
  });
}

function showHelp() {
  const wasPhase = state.phase;
  showOverlay(`
    <h2>HOW TO <span class="accent">PLAY</span></h2>
    <table>
      <tr><td>Turn order</td><td>Units act by speed, fastest first — watch the strip above the board.</td></tr>
      <tr><td>Move</td><td>Blue tiles are reachable. Forests and hills cost 2; rivers and crags block.</td></tr>
      <tr><td>Attack</td><td>Click a red foe. The forecast shows damage, hit chance, crit and the counterattack first.</td></tr>
      <tr><td>Flanking</td><td>Allies beside your target add +2 damage and +8% hit each. Surround the big ones.</td></tr>
      <tr><td>Terrain</td><td>Forest and forts blunt blows; hills stretch bows and staves by one tile.</td></tr>
      <tr><td>Abilities</td><td>Each banner-bearer has a signature skill on a cooldown — press Q or the orange button.</td></tr>
      <tr><td>Keys</td><td>Arrows/WASD cursor, Enter confirm, Q ability, E wait, Esc cancel, M sound, H help.</td></tr>
    </table>
    <button class="big-btn" id="overlay-main-btn" type="button">Back to Battle</button>`);
  el('overlay-main-btn').addEventListener('click', () => {
    hideOverlay();
    if (wasPhase === 'title') showTitle();
    else if (wasPhase === 'intro') showChapterIntro();
  });
}

function showOverlay(html) {
  const overlay = el('overlay');
  overlay.innerHTML = html;
  overlay.classList.remove('hidden');
}
function hideOverlay() { el('overlay').classList.add('hidden'); }

function toast(text, ms = 1100) {
  const node = el('phase-toast');
  node.textContent = text;
  node.classList.remove('hidden');
  if (ms > 0) setTimeout(() => node.classList.add('hidden'), ms);
}

// ---------------------------------------------------------------- turn flow

async function nextActivation() {
  if (checkChapterEnd()) return;
  const nextId = state.roundOrder.find((id) => {
    const u = state.units.find((unit) => unit.id === id);
    return u && u.alive && !u.acted;
  });
  if (nextId === undefined) {
    endRound();
    return;
  }
  const unit = state.units.find((u) => u.id === nextId);
  state.activeId = unit.id;
  state.inspectId = unit.id;
  state.movedFrom = null;
  state.abilityMode = false;
  state.forecastTargetId = null;
  state.cursor = { x: unit.x, y: unit.y };
  if (unit.abilityCooldown > 0) unit.abilityCooldown--;

  // Start-of-turn terrain and status ticks, each explained in the log.
  if (terrainCharAt(state.chapter, unit.x, unit.y) === '+' && unit.hp < unit.maxHp) {
    const healed = Math.min(4, unit.maxHp - unit.hp);
    unit.hp += healed;
    addFloater(unit, `+${healed}`, '#7dd069');
    addLog(`${nameOf(unit)} mends <span class="log-good">${healed} HP</span> inside the fort.`);
  }
  if (unit.burnRounds > 0 && unit.alive) {
    addLog(`${nameOf(unit)} burns for <span class="log-dmg">3</span>.`);
    applyDamage(unit, 3, 'burn');
    await sleep(420);
    if (!unit.alive) { endActivation(unit); return; }
  }

  if (unit.side === 'ally') {
    state.phase = 'player';
    state.dangerTiles = null;
    refreshOverlays();
    updateHud();
    canvas.focus();
  } else {
    state.phase = 'enemy';
    refreshOverlays();
    updateHud();
    await sleep(620);
    await runEnemyActivation(unit);
  }
}

function endRound() {
  for (const u of state.units) {
    if (u.shieldRounds > 0) u.shieldRounds--;
    if (u.curseRounds > 0) u.curseRounds--;
    if (u.burnRounds > 0) u.burnRounds--;
  }
  state.round++;
  state.stats.roundsPlayed++;
  buildRoundOrder();
  addLog(`<b>Round ${state.round}</b> — the banner still flies.`);
  toast(`ROUND ${state.round}`, 900);
  sfx.turn();
  setTimeout(nextActivation, 650);
}

function endActivation(unit) {
  unit.acted = true;
  if (state.phase !== 'over') state.phase = 'between'; // lock input between activations
  state.abilityMode = false;
  state.reach = null;
  state.attackTiles = [];
  state.pathPreview = [];
  state.forecastTargetId = null;
  updateHud();
  setTimeout(nextActivation, 260);
}

function checkChapterEnd() {
  if (state.phase === 'over') return true;
  if (livingFoes().length === 0) {
    state.phase = 'over';
    state.stats.chaptersWon++;
    sfx.victory();
    const lastChapter = state.chapterIndex >= CHAPTERS.length - 1;
    const survivors = livingAllies().map((u) => `${u.name} (${u.hp}/${u.maxHp})`).join(' &middot; ');
    showOverlay(`
      <h2>${lastChapter ? 'THE BANNER <span class="accent">ENDURES</span>' : 'CHAPTER <span class="accent">WON</span>'}</h2>
      <p>${lastChapter
        ? 'Vex is broken, the Emberhold gate stands open, and five banner-bearers walk out of the smoke together.'
        : 'The field is yours. The banner-bearers rest, mend their gear, and grow stronger: +1 attack, +4 HP.'}</p>
      <div class="stats">
        <div class="stat"><b>${state.round}</b><span>Rounds</span></div>
        <div class="stat"><b>${state.stats.foesFelled}</b><span>Foes felled</span></div>
        <div class="stat"><b>${state.stats.damageDealt}</b><span>Damage dealt</span></div>
        <div class="stat"><b>${livingAllies().length}/5</b><span>Standing</span></div>
      </div>
      <p class="roster-line">${survivors}</p>
      <button class="big-btn" id="overlay-main-btn" type="button">${lastChapter ? 'Play the Campaign Again' : 'March to ' + CHAPTERS[state.chapterIndex + 1].shortName}</button>`);
    el('overlay-main-btn').addEventListener('click', () => {
      hideOverlay();
      if (lastChapter) startCampaign();
      else startChapter(state.chapterIndex + 1, { showIntro: true });
    });
    updateHud();
    return true;
  }
  if (livingAllies().length === 0) {
    state.phase = 'over';
    sfx.defeat();
    showOverlay(`
      <h2>THE BANNER <span class="accent">FALLS</span></h2>
      <p>Every banner-bearer is down — but a banner can be raised again.
      Re-read the forecast, keep Sera behind the shield line, and flank.</p>
      <div class="stats">
        <div class="stat"><b>${state.round}</b><span>Rounds held</span></div>
        <div class="stat"><b>${state.stats.foesFelled}</b><span>Foes felled</span></div>
        <div class="stat"><b>${livingFoes().length}</b><span>Foes remain</span></div>
      </div>
      <button class="big-btn" id="overlay-main-btn" type="button">Retry ${state.chapter.shortName}</button>`);
    el('overlay-main-btn').addEventListener('click', () => {
      hideOverlay();
      startChapter(state.chapterIndex, { showIntro: true });
    });
    updateHud();
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- overlays

function refreshOverlays() {
  const unit = activeUnit();
  state.attackTiles = [];
  state.dangerTiles = null;
  if (!unit || !unit.alive) { state.reach = null; return; }
  if (unit.side === 'ally' && state.phase === 'player') {
    state.reach = unit.hasMoved ? null : reachableTiles(state, unit);
    // Red marks every foe this unit could strike this activation,
    // including after a move — click one and she goes to it.
    const threat = new Set();
    const origins = state.reach
      ? [...state.reach.tiles.values()]
      : [{ x: unit.x, y: unit.y }];
    for (const origin of origins) {
      for (const tile of attackRangeFrom(state, unit, origin.x, origin.y)) {
        threat.add(key(tile.x, tile.y));
      }
    }
    state.attackTiles = livingFoes()
      .filter((foe) => threat.has(key(foe.x, foe.y)))
      .map((foe) => ({ x: foe.x, y: foe.y }));
    if (state.abilityMode) state.abilityTiles = abilityTargets(state, unit);
  } else if (unit.side === 'foe') {
    state.reach = null;
    const reach = reachableTiles(state, unit);
    const danger = new Map();
    for (const origin of reach.tiles.values()) {
      for (const tile of attackRangeFrom(state, unit, origin.x, origin.y)) {
        danger.set(key(tile.x, tile.y), tile);
      }
    }
    state.dangerTiles = [...danger.values()];
  }
}

// Best tile to strike `target` from: already in range beats moving;
// otherwise cheapest move, then best cover.
function strikeOrigin(unit, target) {
  if (canAttackFrom(state, unit, unit.x, unit.y, target)) {
    return { x: unit.x, y: unit.y, cost: 0 };
  }
  if (!state.reach) return null;
  let best = null;
  for (const tile of state.reach.tiles.values()) {
    if (!canAttackFrom(state, unit, tile.x, tile.y, target)) continue;
    const terrain = terrainAt(state.chapter, tile.x, tile.y);
    const score = tile.cost * 10 - terrain.defense * 3 - terrain.evade * 0.1;
    if (!best || score < best.score) best = { ...tile, score };
  }
  return best;
}

// ---------------------------------------------------------------- combat

function addFloater(unit, text, color, big = false) {
  state.floaters.push({
    x: unit.drawX * TILE + TILE / 2, y: unit.drawY * TILE + 6,
    text, color, big, t: 0, duration: 1150,
  });
}

function applyDamage(unit, amount, source) {
  unit.hp = Math.max(0, unit.hp - amount);
  unit.flash = 0.85;
  if (unit.side === 'foe') state.stats.damageDealt += amount;
  if (unit.hp <= 0 && unit.alive) {
    unit.alive = false;
    unit.deathFade = 1;
    if (unit.side === 'foe') state.stats.foesFelled++;
    addFloater(unit, 'FELLED', '#ffd94d', true);
    addLog(`${nameOf(unit)} the ${unit.title} is <b>felled</b>${source ? ' by ' + source : ''}!`);
    sfx.death();
    state.shake = Math.max(state.shake, 5);
  }
}

async function animateMove(unit, path) {
  if (!path.length) return;
  sfx.move();
  for (const step of path) {
    unit.facing = step.x > unit.x ? 1 : step.x < unit.x ? -1 : unit.facing;
    const fromX = unit.drawX, fromY = unit.drawY;
    const started = performance.now();
    const duration = 118;
    await new Promise((resolve) => {
      const frame = (now) => {
        const t = Math.min(1, (now - started) / duration);
        unit.drawX = fromX + (step.x - fromX) * t;
        unit.drawY = fromY + (step.y - fromY) * t - Math.sin(t * Math.PI) * 0.14;
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
    unit.x = step.x; unit.y = step.y;
    unit.drawX = step.x; unit.drawY = step.y;
  }
}

async function fireProjectile(attacker, defender, color, arc, radius) {
  const x0 = attacker.drawX * TILE + 32, y0 = attacker.drawY * TILE + 26;
  const x1 = defender.drawX * TILE + 32, y1 = defender.drawY * TILE + 30;
  const length = Math.hypot(x1 - x0, y1 - y0) || 1;
  const fx = {
    kind: 'projectile', x0, y0, x1, y1, arc, color, radius,
    dx: (x1 - x0) / length, dy: (y1 - y0) / length, t: 0, duration: 300,
  };
  state.effects.push(fx);
  await sleep(300);
}

function burstAt(unit, color, radius = 30) {
  state.effects.push({
    kind: 'burst', x: unit.drawX * TILE + 32, y: unit.drawY * TILE + 32,
    color, radius, seed: roll() * 6.28, t: 0, duration: 460,
  });
}

// One strike, rolled against the forecast. Returns true if it landed.
async function resolveStrike(attacker, defender, options = {}) {
  const forecast = forecastStrike(state, attacker, defender, options);
  attacker.facing = defender.x >= attacker.x ? 1 : -1;
  const label = options.label || attacker.weapon;
  if (attacker.ranged) {
    sfx.bow();
    await fireProjectile(attacker, defender,
      attacker.kind === 'mage' || attacker.kind === 'hexer' ? '#ffb35c' : '#f3e5c8',
      attacker.kind === 'archer' || attacker.kind === 'crossbow' ? 42 : 14,
      attacker.ranged && attacker.kind !== 'archer' && attacker.kind !== 'crossbow' ? 5.5 : 3.2);
  } else {
    sfx.sword();
    state.effects.push({
      kind: 'slash', x: defender.drawX * TILE + 32, y: defender.drawY * TILE + 30,
      color: '#ffffff', fromAngle: attacker.facing > 0 ? -2.4 : -0.7, t: 0, duration: 300,
    });
    await sleep(240);
  }
  const hitRoll = roll() * 100;
  if (hitRoll >= forecast.hitChance) {
    addFloater(defender, 'MISS', '#d7e3ee');
    const cover = terrainAt(state.chapter, defender.x, defender.y);
    addLog(`${nameOf(attacker)}'s ${label} misses ${nameOf(defender)}` +
      (cover.evade > 0 ? ` — ${cover.name.toLowerCase()} cover (${forecast.hitChance}% to hit).` : ` (${forecast.hitChance}% to hit).`));
    sfx.miss();
    return false;
  }
  const crit = roll() * 100 < forecast.critChance;
  const damage = crit ? Math.round(forecast.damage * 1.5) : forecast.damage;
  addFloater(defender, crit ? `${damage} CRIT!` : String(damage),
    crit ? '#ffd94d' : defender.side === 'ally' ? '#ff8a75' : '#ffb35c', crit);
  burstAt(defender, crit ? '#ffd94d' : '#e8703a', crit ? 40 : 28);
  state.shake = Math.max(state.shake, crit ? 7 : 3.5);
  sfx.hurt();
  addLog(`${nameOf(attacker)} hits ${nameOf(defender)} with ${label} for ` +
    `<span class="log-dmg">${damage}</span>${crit ? ' — <b>critical!</b>' : ''}` +
    (forecast.flanks ? ` (flanked ×${forecast.flanks})` : '') + '.');
  applyDamage(defender, damage, attacker.name);
  await sleep(430);
  return true;
}

async function resolveAttackWithCounter(attacker, defender, options = {}) {
  const landed = await resolveStrike(attacker, defender, options);
  if (defender.alive && options.allowCounter !== false &&
      canAttackFrom(state, defender, defender.x, defender.y, attacker)) {
    addLog(`${nameOf(defender)} counterattacks!`);
    await sleep(240);
    await resolveStrike(defender, attacker, { label: 'counter' });
  }
  return landed;
}

async function resolveAbility(unit, targetTile) {
  const ability = unit.ability;
  unit.abilityCooldown = ability.cooldown;
  const occupant = targetTile ? unitAt(state.units, targetTile.x, targetTile.y) : null;

  if (ability.id === 'bulwark') {
    sfx.shield();
    const guarded = [unit, ...allies().filter((a) =>
      a.alive && a !== unit && manhattan(a.x, a.y, unit.x, unit.y) === 1)];
    for (const ally of guarded) {
      ally.shieldRounds = 2;
      burstAt(ally, '#57a7f2', 26);
      addFloater(ally, 'SHIELDED', '#9fd0ff');
    }
    addLog(`${nameOf(unit)} raises <b>Bulwark</b> — ${guarded.map((a) => a.name).join(', ')} gain +4 defense.`);
    await sleep(520);
  } else if (ability.id === 'mend' && occupant) {
    sfx.heal();
    const healed = Math.min(14, occupant.maxHp - occupant.hp);
    occupant.hp += healed;
    burstAt(occupant, '#7dd069', 30);
    addFloater(occupant, `+${healed}`, '#7dd069', true);
    addLog(`${nameOf(unit)} mends ${nameOf(occupant)} for <span class="log-good">${healed} HP</span>.`);
    await sleep(520);
  } else if (ability.id === 'ember-nova' && targetTile) {
    sfx.nova();
    state.shake = Math.max(state.shake, 8);
    const tiles = novaTiles(targetTile.x, targetTile.y);
    for (const tile of tiles) {
      state.effects.push({ kind: 'novaTile', x: tile.x, y: tile.y, t: 0, duration: 620 });
    }
    await sleep(340);
    const victims = livingFoes().filter((foe) =>
      tiles.some((t) => t.x === foe.x && t.y === foe.y));
    for (const victim of victims) {
      addFloater(victim, '10', '#ffb35c', true);
      burstAt(victim, '#e8703a', 34);
      victim.burnRounds = 2;
      applyDamage(victim, 10, 'Ember Nova');
    }
    addLog(`${nameOf(unit)} unleashes <b>Ember Nova</b> — ` +
      (victims.length
        ? `${victims.map((v) => v.name).join(', ')} take <span class="log-dmg">10</span> and burn.`
        : 'the blast finds only empty stone.'));
    await sleep(560);
  } else if (ability.id === 'piercing-volley' && occupant) {
    await resolveAttackWithCounter(unit, occupant, {
      piercesTerrain: true, bonusDamage: 3, label: 'Piercing Volley',
    });
  } else if (ability.id === 'lance-rush' && occupant) {
    const landed = await resolveAttackWithCounter(unit, occupant, {
      bonusDamage: 6, label: 'Lance Rush', allowCounter: false,
    });
    if (landed && occupant.alive) {
      const dx = Math.sign(occupant.x - unit.x);
      const dy = Math.sign(occupant.y - unit.y);
      const nx = occupant.x + dx, ny = occupant.y + dy;
      if (inBounds(nx, ny) && terrainAt(state.chapter, nx, ny).passable &&
          !unitAt(state.units, nx, ny)) {
        occupant.x = nx; occupant.y = ny;
        occupant.drawX = nx; occupant.drawY = ny;
        addFloater(occupant, 'KNOCKED BACK', '#ffd94d');
        addLog(`${nameOf(occupant)} is driven back a tile by the lance.`);
        await sleep(360);
      }
    }
  } else if (ability.id === 'curse' && occupant) {
    sfx.curse();
    occupant.curseRounds = 2;
    burstAt(occupant, '#9a5fc0', 30);
    addFloater(occupant, 'CURSED −4 ATK', '#c9a0e8', true);
    addLog(`${nameOf(unit)} curses ${nameOf(occupant)}: −4 attack for two rounds.`);
    await sleep(520);
  } else if (ability.id === 'slam' && occupant) {
    const splashed = state.units.filter((u) =>
      u.alive && u.side !== unit.side && u !== occupant &&
      manhattan(u.x, u.y, occupant.x, occupant.y) === 1);
    await resolveAttackWithCounter(unit, occupant, { label: 'Slam' });
    for (const victim of splashed) {
      if (!victim.alive) continue;
      addFloater(victim, '5', '#ff8a75');
      applyDamage(victim, 5, 'the slam');
    }
    if (splashed.length) {
      addLog(`The slam splashes <span class="log-dmg">5</span> onto ${splashed.map((v) => v.name).join(', ')}.`);
      await sleep(420);
    }
  }
}

// ---------------------------------------------------------------- enemy AI

async function runEnemyActivation(unit) {
  if (!unit.alive || state.phase === 'over') return;
  state.busy = true;
  const plan = planEnemyActivation(state, unit);
  if (plan && (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y)) {
    const path = pathTo(plan.reach, unit, plan.moveTo.x, plan.moveTo.y);
    await animateMove(unit, path);
    unit.hasMoved = true;
    refreshOverlays();
    updateHud();
    await sleep(200);
  }
  if (plan && plan.type === 'attack' && plan.target && plan.target.alive) {
    await resolveAttackWithCounter(unit, plan.target);
  } else if (plan && plan.type === 'slam' && plan.target && plan.target.alive) {
    await resolveAbility(unit, { x: plan.target.x, y: plan.target.y });
  } else if (plan && plan.type === 'curse' && plan.target && plan.target.alive) {
    await resolveAbility(unit, { x: plan.target.x, y: plan.target.y });
  } else {
    addLog(`${nameOf(unit)} the ${unit.title} advances, watching for an opening.`);
    await sleep(300);
  }
  state.busy = false;
  endActivation(unit);
}

// ---------------------------------------------------------------- player orders

async function playerMoveTo(unit, tile) {
  if (!state.reach) return false;
  const path = pathTo(state.reach, unit, tile.x, tile.y);
  if (!path.length) return false;
  state.busy = true;
  state.movedFrom = { x: unit.x, y: unit.y };
  state.pathPreview = [];
  await animateMove(unit, path);
  unit.hasMoved = true;
  state.busy = false;
  refreshOverlays();
  updateHud();
  return true;
}

async function playerAttack(unit, target) {
  const origin = strikeOrigin(unit, target);
  if (!origin) {
    addLog(`${nameOf(target)} is beyond ${unit.name}'s reach this turn.`);
    updateHud();
    return;
  }
  state.busy = true;
  if (origin.cost > 0) {
    state.movedFrom = { x: unit.x, y: unit.y };
    await animateMove(unit, pathTo(state.reach, unit, origin.x, origin.y));
    unit.hasMoved = true;
  }
  state.reach = null;
  state.attackTiles = [];
  state.pathPreview = [];
  await resolveAttackWithCounter(unit, target);
  state.busy = false;
  endActivation(unit);
}

async function playerAbility(unit, targetTile) {
  state.busy = true;
  state.abilityMode = false;
  state.reach = null;
  state.attackTiles = [];
  state.novaPreview = [];
  await resolveAbility(unit, targetTile);
  state.busy = false;
  endActivation(unit);
}

function toggleAbilityMode() {
  const unit = activeUnit();
  if (!unit || unit.side !== 'ally' || state.phase !== 'player' || state.busy) return;
  if (unit.abilityCooldown > 0) {
    addLog(`${unit.ability.name} needs ${unit.abilityCooldown} more round(s) to recharge.`);
    updateHud();
    return;
  }
  if (unit.ability.target === 'self') {
    playerAbility(unit, null);
    return;
  }
  state.abilityMode = !state.abilityMode;
  state.novaPreview = [];
  refreshOverlays();
  if (state.abilityMode) {
    addLog(`Choose a target for <b>${unit.ability.name}</b> — purple tiles. Esc cancels.`);
  }
  updateHud();
}

function undoMove() {
  const unit = activeUnit();
  if (!unit || !state.movedFrom || state.busy || state.phase !== 'player') return;
  unit.x = state.movedFrom.x; unit.y = state.movedFrom.y;
  unit.drawX = unit.x; unit.drawY = unit.y;
  unit.hasMoved = false;
  state.movedFrom = null;
  sfx.select();
  refreshOverlays();
  updateHud();
}

function waitTurn() {
  const unit = activeUnit();
  if (!unit || unit.side !== 'ally' || state.phase !== 'player' || state.busy) return;
  addLog(`${nameOf(unit)} holds position and waits.`);
  endActivation(unit);
}

async function handleTileChosen(x, y) {
  if (state.phase !== 'player' || state.busy) return;
  const unit = activeUnit();
  if (!unit || unit.side !== 'ally') return;
  const occupant = unitAt(state.units, x, y);

  if (state.abilityMode) {
    const valid = state.abilityTiles.some((t) => t.x === x && t.y === y);
    if (valid) { await playerAbility(unit, { x, y }); return; }
    state.abilityMode = false;
    state.novaPreview = [];
    refreshOverlays();
    updateHud();
    return;
  }

  if (occupant && occupant.side === 'foe') {
    state.inspectId = occupant.id;
    await playerAttack(unit, occupant);
    return;
  }
  if (occupant && occupant !== unit) {
    state.inspectId = occupant.id;
    sfx.select();
    updateHud();
    return;
  }
  if (state.reach && state.reach.tiles.has(key(x, y)) && (x !== unit.x || y !== unit.y)) {
    await playerMoveTo(unit, { x, y });
    return;
  }
  state.inspectId = unit.id;
  updateHud();
}

function updateHover(x, y) {
  state.cursor = { x, y };
  state.hover = { x, y };
  const unit = activeUnit();
  state.pathPreview = [];
  state.novaPreview = [];
  state.forecastTargetId = null;
  state.forecastFrom = null;
  if (!unit) { updateHud(); return; }
  const occupant = unitAt(state.units, x, y);

  if (state.phase === 'player' && unit.side === 'ally' && !state.busy) {
    if (state.abilityMode) {
      if (unit.ability.id === 'ember-nova' &&
          state.abilityTiles.some((t) => t.x === x && t.y === y)) {
        state.novaPreview = novaTiles(x, y);
      }
      if (occupant) state.forecastTargetId = occupant.id;
    } else if (occupant && occupant.side === 'foe') {
      const origin = strikeOrigin(unit, occupant);
      if (origin) {
        state.forecastTargetId = occupant.id;
        state.forecastFrom = origin;
        if (origin.cost > 0 && state.reach) {
          state.pathPreview = pathTo(state.reach, unit, origin.x, origin.y);
        }
      }
    } else if (state.reach && state.reach.tiles.has(key(x, y))) {
      state.pathPreview = pathTo(state.reach, unit, x, y);
    }
  }
  if (occupant) state.inspectId = occupant.id;
  updateHud();
}

// ---------------------------------------------------------------- HUD

function unitCardHtml(unit) {
  if (!unit) return '<h2>Banner-Bearer</h2><p class="empty">No unit selected.</p>';
  const frac = unit.hp / unit.maxHp;
  const barClass = frac > 0.5 ? '' : frac > 0.25 ? 'low' : 'critical';
  const range = unit.minRange === unit.maxRange
    ? String(unit.maxRange) : `${unit.minRange}–${unit.maxRange}`;
  const chips = [];
  if (unit.shieldRounds > 0) chips.push('<span class="status-chip">Shielded +4 DEF</span>');
  if (unit.burnRounds > 0) chips.push('<span class="status-chip bad">Burning −3/turn</span>');
  if (unit.curseRounds > 0) chips.push('<span class="status-chip bad">Cursed −4 ATK</span>');
  if (unit.acted && unit.alive) chips.push('<span class="status-chip">Has acted</span>');
  const abilityState = unit.ability.id === 'none' ? ''
    : unit.abilityCooldown > 0 ? ` (recharging: ${unit.abilityCooldown})` : ' (ready)';
  return `
    <div class="unit-head">
      <div class="portrait ${unit.side}">${unit.glyph}</div>
      <div>
        <h3>${unit.name}</h3>
        <div class="class-line">Lv ${unit.level} ${unit.title} &middot; ${unit.weapon} &middot; ${unit.side === 'ally' ? 'Banner-bearer' : 'Foe'}</div>
      </div>
    </div>
    <div class="hp-bar ${barClass}"><i style="width:${Math.max(0, frac * 100)}%"></i><span>HP ${unit.hp} / ${unit.maxHp}</span></div>
    <div class="stat-grid">
      <div><b>${unit.atk}</b><span>Attack</span></div>
      <div><b>${unit.def}</b><span>Defense</span></div>
      <div><b>${unit.move}</b><span>Move</span></div>
      <div><b>${range}</b><span>Range</span></div>
    </div>
    <div class="status-line">${chips.join('') || '<span style="color:#7a6440">No status effects.</span>'}</div>
    <p class="ability-line"><b>${unit.ability.name}</b>${abilityState} — ${unit.ability.blurb}</p>`;
}

function forecastHtml() {
  const unit = activeUnit();
  const target = state.units.find((u) => u.id === state.forecastTargetId);
  if (state.abilityMode && unit) {
    if (unit.ability.id === 'ember-nova') {
      const victims = livingFoes().filter((foe) =>
        state.novaPreview.some((t) => t.x === foe.x && t.y === foe.y));
      return `<h2>Ember Nova</h2>
        <div class="forecast-vs"><span>${unit.name}</span><span class="arrow">✦</span><span>${victims.length} foe(s)</span></div>
        <div class="forecast-rows">
          <div><span>Damage to each foe</span><b>10 + burning</b></div>
          <div><span>Caught in the blast</span><b>${victims.map((v) => v.name).join(', ') || '— aim at a cluster —'}</b></div>
        </div>
        <p class="forecast-note">Plus-shaped blast. Allies are never burned by their own banner's fire.</p>`;
    }
    if (target) {
      const ability = unit.ability;
      const note = ability.id === 'mend'
        ? `Restores up to 14 HP to ${target.name}.`
        : ability.id === 'piercing-volley'
          ? 'Ignores terrain defense, +3 damage. Counterattack possible.'
          : ability.id === 'lance-rush'
            ? '+6 damage and knockback. No counterattack.'
            : ability.blurb;
      return `<h2>${ability.name}</h2>
        <div class="forecast-vs"><span>${unit.name}</span><span class="arrow">✦</span><span>${target.name}</span></div>
        <p class="forecast-note" style="font-size:13.5px;color:#43331c">${note}</p>
        <p class="forecast-note">Click the purple tile to commit. Esc cancels.</p>`;
    }
    return `<h2>${unit.ability.name}</h2><p class="empty">${unit.ability.blurb}<br>Hover a purple tile to preview.</p>`;
  }
  if (!unit || !target || target.side === unit.side) {
    const threatCount = state.attackTiles.length;
    return `<h2>Battle Forecast</h2>
      <p class="empty">${state.phase === 'player' && unit
        ? threatCount
          ? `${unit.name} can strike <b>${threatCount} foe(s)</b> this turn — hover a red foe to read the exact forecast before committing.`
          : `No foe is within ${unit.name}'s reach. Move toward the red danger zone, take cover, or wait.`
        : 'Hover a foe during your move to read damage, hit chance, crit and counterattack before you commit.'}</p>`;
  }
  const from = state.forecastFrom || { x: unit.x, y: unit.y, cost: 0 };
  const ghost = { ...unit, x: from.x, y: from.y };
  const strike = forecastStrike(state, ghost, target);
  const counter = forecastCounter(state, ghost, target);
  const targetAfter = Math.max(0, target.hp - strike.damage);
  return `<h2>Battle Forecast ${from.cost > 0 ? '· after moving' : ''}</h2>
    <div class="forecast-vs"><span>${unit.name}</span><span class="arrow">⚔</span><span>${target.name}</span></div>
    <div class="forecast-rows">
      <div><span>Damage</span><b>${strike.damage}${strike.kills ? ' <span class="kill">— LETHAL</span>' : ''}</b></div>
      <div><span>Hit chance</span><b>${strike.hitChance}%</b></div>
      <div><span>Critical (×1.5)</span><b>${strike.critChance}%</b></div>
      <div><span>${target.name} HP</span><b>${target.hp} → ${targetAfter}</b></div>
      <div><span>Counterattack</span><b>${counter
        ? `${counter.damage} dmg at ${counter.hitChance}%${counter.kills ? ' <span class="kill">— LETHAL</span>' : ''}`
        : '<span class="safe">none — out of reach</span>'}</b></div>
    </div>
    ${strike.reasons.length ? `<p class="forecast-note">${strike.reasons.join(' · ')}</p>` : ''}`;
}

function updateHud() {
  el('chapter-name').textContent = state.chapter.name;
  el('round-label').textContent = `Round ${state.round}`;
  el('objective-text').textContent =
    `${state.chapter.objective} (${livingFoes().length} foe(s) remain)`;
  const phaseLabel = el('phase-label');
  const unit = activeUnit();
  if (state.phase === 'player' && unit) {
    phaseLabel.textContent = `${unit.name.toUpperCase()}'S MOVE`;
    phaseLabel.className = 'phase-player';
  } else if (state.phase === 'enemy' && unit) {
    phaseLabel.textContent = `ENEMY — ${unit.name.toUpperCase()}`;
    phaseLabel.className = 'phase-enemy';
  } else if (state.phase === 'over') {
    phaseLabel.textContent = livingFoes().length === 0 ? 'VICTORY' : 'DEFEAT';
    phaseLabel.className = livingFoes().length === 0 ? 'phase-player' : 'phase-enemy';
  } else {
    phaseLabel.textContent = 'EMBER BANNER';
    phaseLabel.className = 'phase-player';
  }

  el('turn-order').innerHTML = state.roundOrder.map((id) => {
    const u = state.units.find((unit2) => unit2.id === id);
    if (!u) return '';
    const classes = [u.side, u.id === state.activeId ? 'active' : '', u.acted || !u.alive ? 'done' : ''].join(' ');
    const frac = Math.max(0, u.hp / u.maxHp * 100);
    return `<li class="${classes}" title="${u.name} the ${u.title} — HP ${u.hp}/${u.maxHp}">${u.glyph}<span class="hp-mini"><i style="width:${frac}%"></i></span></li>`;
  }).join('');

  const inspected = state.units.find((u) => u.id === state.inspectId) || unit;
  el('active-card').innerHTML = unitCardHtml(inspected);
  el('forecast-card').innerHTML = forecastHtml();

  const terrain = terrainAt(state.chapter, state.cursor.x, state.cursor.y);
  const occupant = unitAt(state.units, state.cursor.x, state.cursor.y);
  el('terrain-card').innerHTML =
    `<b>${terrain.name}</b>${occupant ? ` — ${occupant.name} the ${occupant.title}` : ''}<br>` +
    `<span class="terrain-effects">${terrain.blurb}</span>`;

  const abilityBtn = el('btn-ability');
  const undoBtn = el('btn-undo');
  const waitBtn = el('btn-wait');
  const playerTurn = state.phase === 'player' && unit && unit.side === 'ally' && !state.busy;
  if (unit && unit.side === 'ally') {
    abilityBtn.textContent = unit.abilityCooldown > 0
      ? `✦ ${unit.ability.name} (${unit.abilityCooldown})`
      : `✦ ${unit.ability.name} (Q)`;
  } else {
    abilityBtn.textContent = '✦ Ability (Q)';
  }
  abilityBtn.disabled = !playerTurn || (unit && unit.abilityCooldown > 0);
  abilityBtn.classList.toggle('armed', state.abilityMode);
  undoBtn.disabled = !playerTurn || !state.movedFrom;
  waitBtn.disabled = !playerTurn;
  trimBattleLog();
  el('action-note').textContent = !playerTurn
    ? state.phase === 'enemy' && unit
      ? `${unit.name} the ${unit.title} is acting. Red tiles are where this foe can strike.`
      : 'The banner awaits your order.'
    : state.abilityMode
      ? `Targeting ${unit.ability.name}: click a purple tile, Esc to cancel.`
      : unit.hasMoved
        ? `${unit.name} has moved. Attack a red foe, use ${unit.ability.name}, undo, or wait.`
        : `${unit.name}: click a blue tile to move, or click a red foe to move and strike in one order.`;
}

// ---------------------------------------------------------------- input

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / TILE);
  const y = Math.floor((event.clientY - rect.top) / TILE);
  return inBounds(x, y) ? { x, y } : null;
}

canvas.addEventListener('mousemove', (event) => {
  const tile = tileFromEvent(event);
  if (tile && (tile.x !== state.cursor.x || tile.y !== state.cursor.y)) {
    updateHover(tile.x, tile.y);
  }
});
canvas.addEventListener('click', (event) => {
  const tile = tileFromEvent(event);
  if (tile) { updateHover(tile.x, tile.y); handleTileChosen(tile.x, tile.y); }
});

document.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  const moves = {
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  };
  if (moves[k]) {
    event.preventDefault();
    const nx = Math.max(0, Math.min(COLS - 1, state.cursor.x + moves[k][0]));
    const ny = Math.max(0, Math.min(ROWS - 1, state.cursor.y + moves[k][1]));
    updateHover(nx, ny);
  } else if (k === 'enter' || k === ' ') {
    event.preventDefault();
    handleTileChosen(state.cursor.x, state.cursor.y);
  } else if (k === 'q') toggleAbilityMode();
  else if (k === 'e') waitTurn();
  else if (k === 'escape') {
    if (state.abilityMode) {
      state.abilityMode = false;
      state.novaPreview = [];
      refreshOverlays();
      updateHud();
    }
  } else if (k === 'm') toggleSound();
  else if (k === 'h') showHelp();
});

function toggleSound() {
  setSoundEnabled(!soundEnabled());
  el('btn-sound').textContent = soundEnabled() ? 'Sound: On' : 'Sound: Off';
  if (soundEnabled()) sfx.select();
}

el('btn-ability').addEventListener('click', toggleAbilityMode);
el('btn-undo').addEventListener('click', undoMove);
el('btn-wait').addEventListener('click', waitTurn);
el('btn-sound').addEventListener('click', toggleSound);
el('btn-help').addEventListener('click', showHelp);
el('btn-restart').addEventListener('click', () => { hideOverlay(); startCampaign(); });

// ---------------------------------------------------------------- render loop

let lastFrame = performance.now();
function tick(now) {
  const dt = Math.min(64, now - lastFrame);
  lastFrame = now;
  for (const fx of state.effects) fx.t += dt / fx.duration;
  state.effects = state.effects.filter((fx) => fx.t < 1);
  for (const floater of state.floaters) floater.t += dt / floater.duration;
  state.floaters = state.floaters.filter((f) => f.t < 1);
  for (const unit of state.units) {
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt / 320);
    if (!unit.alive && unit.deathFade > 0) unit.deathFade = Math.max(0, unit.deathFade - dt / 900);
  }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt / 38);
  drawBoard(ctx, state, now);
  window.emberBannerState = state; // handy for play-testing in devtools
requestAnimationFrame(tick);
}

// ---------------------------------------------------------------- screenshot scenes
// ?shot=cover|nova|enemy|victory poses a real mid-battle state — same units,
// same overlays, same forecast math — so screenshots show the game itself.

function place(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.drawX = x; unit.drawY = y;
  if (hp !== undefined) unit.hp = hp;
}
const byKind = (kind, nth = 0) => state.units.filter((u) => u.kind === kind)[nth];

function poseMidBattle() {
  startChapter(0);
  state.round = 3;
  place(byKind('knight'), 7, 4, 29);
  place(byKind('cavalier'), 6, 5, 24);
  place(byKind('archer'), 5, 2, 24);
  place(byKind('mage'), 6, 4, 19);
  place(byKind('cleric'), 5, 5, 25);
  place(byKind('raider', 0), 9, 4, 14);
  place(byKind('raider', 1), 10, 6, 18);
  place(byKind('crossbow'), 11, 4, 22);
  place(byKind('raider', 2), 10, 3, 26);
  place(byKind('hexer'), 12, 6, 21);
  place(byKind('brute'), 10, 5, 31);
  byKind('brute').name = 'Hulda';
  byKind('knight').shieldRounds = 2;
  byKind('brute').burnRounds = 1;
  addLog(`<span class="log-ally">Wren</span> hits <span class="log-foe">Grim</span> with Yew Longbow for <span class="log-dmg">9</span> from the hill.`);
  addLog(`<span class="log-ally">Maren</span> raises <b>Bulwark</b> — Maren, Ilya gain +4 defense.`);
  addLog(`<span class="log-foe">Hulda</span> burns for <span class="log-dmg">3</span>.`);
}

function setOrder(activeKind, actedKinds) {
  const order = [];
  const active = byKind(activeKind);
  for (const kind of actedKinds) {
    const u = byKind(kind);
    u.acted = true;
    order.push(u.id);
  }
  order.push(active.id);
  for (const u of state.units) {
    if (!order.includes(u.id)) order.push(u.id);
  }
  state.roundOrder = order;
  state.activeId = active.id;
  state.inspectId = active.id;
  return active;
}

function setupShotScene(name) {
  hideOverlay();
  if (name === 'cover') {
    poseMidBattle();
    const mage = setOrder('mage', ['cavalier', 'hexer']);
    state.phase = 'player';
    mage.hasMoved = false;
    refreshOverlays();
    updateHover(9, 4); // forecast: Ilya strikes Grim across the bridge
    addLog(`<b>Ilya's move</b> — Ember Nova is ready, and the raiders are bunching on the bridge.`);
    updateHud();
  } else if (name === 'nova') {
    poseMidBattle();
    place(byKind('mage'), 8, 4, 19);
    place(byKind('brute'), 10, 4, 34);
    place(byKind('raider', 2), 10, 3, 26);
    place(byKind('crossbow'), 11, 4, 22);
    place(byKind('raider', 0), 10, 5, 20);
    const mage = setOrder('mage', ['cavalier', 'archer']);
    state.phase = 'player';
    state.abilityMode = true;
    refreshOverlays();
    updateHover(10, 4); // nova blast preview over the packed guard
    addLog(`<b>Ember Nova</b> — four foes packed shoulder to shoulder. Perfect.`);
    updateHud();
  } else if (name === 'enemy') {
    startChapter(1);
    state.round = 4;
    place(byKind('knight'), 6, 4, 26);
    place(byKind('cavalier'), 5, 6, 30);
    place(byKind('archer'), 4, 3, 17);
    place(byKind('mage'), 5, 5, 22);
    place(byKind('cleric'), 4, 5, 25);
    place(byKind('brute'), 8, 5, 35);
    place(byKind('raider', 0), 9, 3, 20);
    place(byKind('raider', 1), 10, 6, 26);
    place(byKind('crossbow', 0), 11, 2, 22);
    place(byKind('crossbow', 1), 11, 7, 15);
    place(byKind('hexer'), 12, 4, 21);
    place(byKind('raider', 2), 12, 8, 26);
    byKind('brute').name = 'Hulda';
    byKind('archer').curseRounds = 1;
    const brute = setOrder('brute', ['cavalier', 'hexer', 'archer', 'raider']);
    state.phase = 'enemy';
    state.cursor = { x: 6, y: 4 };
    refreshOverlays();
    addLog(`<span class="log-foe">Mother Vetch</span> curses <span class="log-ally">Wren</span>: −4 attack for two rounds.`);
    addLog(`<span class="log-ally">Tobin</span> hits <span class="log-foe">Pike</span> with Banner Lance for <span class="log-dmg">11</span> (flanked ×1).`);
    addLog(`<b>Enemy turn</b> — Hulda the Brute lumbers into the lane. Do not cluster.`);
    toast('ENEMY TURN', 0);
    state.inspectId = brute.id;
    updateHud();
  } else if (name === 'victory') {
    poseMidBattle();
    state.round = 6;
    for (const foe of foes()) { foe.alive = false; foe.hp = 0; foe.deathFade = 0; }
    place(byKind('knight'), 9, 4, 22);
    place(byKind('cavalier'), 10, 5, 18);
    place(byKind('mage'), 8, 4, 19);
    state.stats.foesFelled = 6;
    state.stats.damageDealt = 148;
    state.phase = 'player';
    setOrder('knight', []);
    refreshOverlays();
    addLog(`<span class="log-ally">Maren</span> hits <span class="log-foe">Hulda</span> for <span class="log-dmg">12</span> — <b>critical!</b>`);
    checkChapterEnd();
  }
  document.body.dataset.ready = '1';
  document.body.dataset.shot = name;
}

// ---------------------------------------------------------------- boot

const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) {
  setupShotScene(shotName);
} else {
  startChapter(0);
  state.phase = 'title';
  state.activeId = state.roundOrder[0];
  refreshOverlays();
  updateHud();
  showTitle();
  document.body.dataset.ready = '1';
}
window.emberBannerState = state; // handy for play-testing in devtools
requestAnimationFrame(tick);
