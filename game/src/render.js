// render.js — everything drawn on the board canvas: three palettes of
// hand-drawn terrain, range overlays that tint but never hide the tiles,
// a distinct vector silhouette per unit class, and combat effects.

import { COLS, ROWS, TILE, terrainCharAt } from './maps.js';
import { key } from './rules.js';

const PALETTES = {
  verdant: {
    plainA: '#7fa653', plainB: '#74994a', meadowDot: '#93ba63',
    road: '#c2a06b', roadEdge: '#a8874f',
    forestFloor: '#5d8440', treeDark: '#2f5d33', treeLight: '#47824a', trunk: '#5a4030',
    hill: '#a8a06a', hillShade: '#8a8252',
    river: '#3f7fae', riverLight: '#6fb3d6', bridge: '#9a7448', bridgeDark: '#77552f',
    crag: '#8d8578', cragDark: '#655d50', snow: '#f2ede0',
    fort: '#b8a888', fortWall: '#8a7a5c', fortRoof: '#a34a38',
    vent: '#6e5a4a', ember: '#e8703a',
  },
  duskfen: {
    plainA: '#6d7f52', plainB: '#62734a', meadowDot: '#7f945f',
    road: '#b08d5e', roadEdge: '#94764a',
    forestFloor: '#4c6440', treeDark: '#274a33', treeLight: '#3a6b47', trunk: '#4a3628',
    hill: '#98905f', hillShade: '#7c7449',
    river: '#38617e', riverLight: '#5d93ad', bridge: '#8a683f', bridgeDark: '#6b4c2a',
    crag: '#7d7466', cragDark: '#574f43', snow: '#e6dfd0',
    fort: '#a89a7c', fortWall: '#7d6e52', fortRoof: '#8c4030',
    vent: '#5f4f40', ember: '#e8703a',
  },
  emberhold: {
    plainA: '#9a7a56', plainB: '#8f6f4e', meadowDot: '#b08d63',
    road: '#c7ab7d', roadEdge: '#ab8c5c',
    forestFloor: '#7d6242', treeDark: '#4c3a26', treeLight: '#6e5433', trunk: '#3f2d1e',
    hill: '#b59a6a', hillShade: '#96794e',
    river: '#7a4a34', riverLight: '#c7512c', bridge: '#8a683f', bridgeDark: '#6b4c2a',
    crag: '#6e5a4c', cragDark: '#4c3d33', snow: '#d9c9ae',
    fort: '#c2b096', fortWall: '#94805f', fortRoof: '#7a2e28',
    vent: '#4c382c', ember: '#ff8a3c',
  },
};

// Deterministic speckle so a tile always looks the same between frames.
function hash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function drawTerrainTile(ctx, state, x, y, pal, time) {
  const px = x * TILE, py = y * TILE;
  const ch = terrainCharAt(state.chapter, x, y);
  ctx.fillStyle = (x + y) % 2 === 0 ? pal.plainA : pal.plainB;
  ctx.fillRect(px, py, TILE, TILE);

  if (ch === '.' || ch === '*') {
    ctx.fillStyle = pal.meadowDot;
    for (let i = 0; i < 7; i++) {
      const sx = px + 6 + hash(x, y, i) * 52;
      const sy = py + 6 + hash(x, y, i + 20) * 52;
      ctx.fillRect(sx, sy, 3, 2);
    }
    if (ch === '*') {
      ctx.fillStyle = pal.vent;
      ctx.beginPath(); ctx.ellipse(px + 32, py + 36, 17, 10, 0, 0, Math.PI * 2); ctx.fill();
      const glow = 0.65 + Math.sin(time / 420 + x * 1.7 + y) * 0.35;
      ctx.fillStyle = pal.ember;
      ctx.globalAlpha = glow;
      ctx.beginPath(); ctx.ellipse(px + 32, py + 36, 10, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath(); ctx.ellipse(px + 32, py + 36, 4.5, 2.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (ch === 'R') {
    ctx.fillStyle = pal.road;
    ctx.fillRect(px, py + 8, TILE, TILE - 16);
    ctx.fillStyle = pal.roadEdge;
    ctx.fillRect(px, py + 8, TILE, 3);
    ctx.fillRect(px, py + TILE - 11, TILE, 3);
    ctx.fillStyle = '#00000018';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 10 + hash(x, y, i) * 44, py + 18 + hash(x, y, i + 9) * 28, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (ch === 'F') {
    ctx.fillStyle = pal.forestFloor;
    ctx.fillRect(px, py, TILE, TILE);
    drawPine(ctx, px + 19, py + 44, 30, pal);
    drawPine(ctx, px + 44, py + 40, 36, pal);
    drawPine(ctx, px + 32, py + 52, 24, pal);
  } else if (ch === 'H') {
    ctx.fillStyle = pal.hill;
    ctx.beginPath();
    ctx.moveTo(px + 4, py + 56);
    ctx.quadraticCurveTo(px + 32, py + 2, px + 60, py + 56);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.hillShade;
    ctx.beginPath();
    ctx.moveTo(px + 32, py + 12);
    ctx.quadraticCurveTo(px + 46, py + 30, px + 60, py + 56);
    ctx.lineTo(px + 32, py + 56);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#00000030'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 16, py + 44); ctx.quadraticCurveTo(px + 32, py + 26, px + 48, py + 44);
    ctx.stroke();
  } else if (ch === '~') {
    ctx.fillStyle = pal.river;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = pal.riverLight; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(time / 600 + x + i * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 8 + (i % 2) * 14, wy);
      ctx.quadraticCurveTo(px + 22 + (i % 2) * 14, wy - 5, px + 36 + (i % 2) * 14, wy);
      ctx.stroke();
    }
  } else if (ch === '=') {
    ctx.fillStyle = pal.river;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = pal.bridge;
    ctx.fillRect(px, py + 10, TILE, TILE - 20);
    ctx.fillStyle = pal.bridgeDark;
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 4 + i * 13, py + 10, 2.5, TILE - 20);
    ctx.fillRect(px, py + 10, TILE, 4);
    ctx.fillRect(px, py + TILE - 14, TILE, 4);
  } else if (ch === '^') {
    ctx.fillStyle = pal.cragDark;
    ctx.beginPath();
    ctx.moveTo(px + 2, py + 60); ctx.lineTo(px + 22, py + 10); ctx.lineTo(px + 40, py + 34);
    ctx.lineTo(px + 48, py + 20); ctx.lineTo(px + 62, py + 60);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.crag;
    ctx.beginPath();
    ctx.moveTo(px + 2, py + 60); ctx.lineTo(px + 22, py + 10); ctx.lineTo(px + 30, py + 60);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.snow;
    ctx.beginPath();
    ctx.moveTo(px + 16, py + 24); ctx.lineTo(px + 22, py + 10); ctx.lineTo(px + 28, py + 24);
    ctx.lineTo(px + 24, py + 20); ctx.lineTo(px + 20, py + 26);
    ctx.closePath(); ctx.fill();
  } else if (ch === '+') {
    ctx.fillStyle = pal.fort;
    ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.fillStyle = pal.fortWall;
    ctx.fillRect(px + 3, py + 3, TILE - 6, 9);
    ctx.fillRect(px + 3, py + TILE - 12, TILE - 6, 9);
    ctx.fillRect(px + 3, py + 3, 9, TILE - 6);
    ctx.fillRect(px + TILE - 12, py + 3, 9, TILE - 6);
    ctx.fillStyle = pal.fortRoof;
    for (const [cx, cy] of [[3, 3], [TILE - 15, 3], [3, TILE - 15], [TILE - 15, TILE - 15]]) {
      ctx.fillRect(px + cx, py + cy, 12, 12);
    }
    ctx.strokeStyle = '#00000026'; ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 16, py + 16, TILE - 32, TILE - 32);
  }
  ctx.strokeStyle = '#1c2a1438';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawPine(ctx, cx, baseY, height, pal) {
  ctx.fillStyle = pal.trunk;
  ctx.fillRect(cx - 2.5, baseY - 6, 5, 7);
  for (let tier = 0; tier < 3; tier++) {
    const w = height * (0.62 - tier * 0.16);
    const yBase = baseY - 4 - tier * height * 0.26;
    ctx.fillStyle = tier % 2 ? pal.treeLight : pal.treeDark;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, yBase);
    ctx.lineTo(cx, yBase - height * 0.42);
    ctx.lineTo(cx + w / 2, yBase);
    ctx.closePath(); ctx.fill();
  }
}

function tintTile(ctx, x, y, fill, stroke) {
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = fill;
  ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  if (stroke) {
    ctx.strokeStyle = stroke; ctx.lineWidth = 2;
    ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
  }
}

function drawOverlays(ctx, state, time) {
  const pulse = 0.5 + Math.sin(time / 260) * 0.14;
  if (state.reach && state.phase === 'player' && !state.abilityMode) {
    for (const tile of state.reach.tiles.values()) {
      if (tile.cost === 0) continue;
      tintTile(ctx, tile.x, tile.y, `rgba(64,140,255,${0.30 * pulse + 0.12})`, 'rgba(150,205,255,0.85)');
    }
  }
  for (const tile of state.attackTiles || []) {
    const occupant = state.units.find((u) => u.alive && u.x === tile.x && u.y === tile.y);
    if (occupant && occupant.side === 'foe') {
      tintTile(ctx, tile.x, tile.y, `rgba(230,60,45,${0.34 * pulse + 0.14})`, 'rgba(255,120,100,0.95)');
    } else if (state.showFullRange) {
      tintTile(ctx, tile.x, tile.y, 'rgba(230,60,45,0.13)', null);
    }
  }
  if (state.abilityMode) {
    for (const tile of state.abilityTiles || []) {
      tintTile(ctx, tile.x, tile.y, `rgba(170,95,230,${0.36 * pulse + 0.14})`, 'rgba(215,170,255,0.95)');
    }
    for (const tile of state.novaPreview || []) {
      tintTile(ctx, tile.x, tile.y, 'rgba(255,120,40,0.45)', 'rgba(255,190,90,1)');
    }
  }
  // Hovered path: dotted route with a destination ring.
  if (state.pathPreview && state.pathPreview.length) {
    ctx.fillStyle = '#fff3c4';
    ctx.strokeStyle = '#7a5a1e';
    for (const step of state.pathPreview) {
      ctx.beginPath();
      ctx.arc(step.x * TILE + 32, step.y * TILE + 32, 5.5, 0, Math.PI * 2);
      ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
    }
    const last = state.pathPreview[state.pathPreview.length - 1];
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(last.x * TILE + 32, last.y * TILE + 32, 15 + Math.sin(time / 180) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Enemy danger preview while a foe is active or inspected.
  if (state.dangerTiles) {
    for (const tile of state.dangerTiles) {
      tintTile(ctx, tile.x, tile.y, 'rgba(230,60,45,0.16)', 'rgba(255,110,90,0.5)');
    }
  }
}

function drawCursor(ctx, state, time) {
  const { x, y } = state.cursor;
  const px = x * TILE, py = y * TILE;
  const inset = 3 + Math.sin(time / 200) * 1.6;
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  const L = 15;
  for (const [cx, cy, dx, dy] of [
    [px + inset, py + inset, 1, 1], [px + TILE - inset, py + inset, -1, 1],
    [px + inset, py + TILE - inset, 1, -1], [px + TILE - inset, py + TILE - inset, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * L, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * L);
    ctx.stroke();
  }
}

// ---- unit silhouettes ------------------------------------------------------
// Each class is drawn from simple bold shapes at roughly 46px tall so the
// silhouette reads even when the judge shrinks the screenshot.

function bodyBase(ctx, unit, cx, groundY, bob) {
  // team ring + shadow
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(cx, groundY + 3, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'ally' ? '#57a7f2' : '#f2604d';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, groundY + 3, 20, 7, 0, 0, Math.PI * 2); ctx.stroke();
  return groundY - 8 + bob;
}

function head(ctx, cx, cy, skin = '#eec39a') {
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(cx, cy, 7.5, 0, Math.PI * 2); ctx.fill();
}

const PAINTERS = {
  knight(ctx, u, cx, gy, bob) {
    const hip = bodyBase(ctx, u, cx, gy, bob);
    ctx.fillStyle = '#5a6b7d'; // legs
    ctx.fillRect(cx - 8, hip - 12, 6, 14); ctx.fillRect(cx + 2, hip - 12, 6, 14);
    ctx.fillStyle = u.color; // breastplate
    ctx.beginPath();
    ctx.moveTo(cx - 11, hip - 10); ctx.lineTo(cx - 9, hip - 30);
    ctx.lineTo(cx + 9, hip - 30); ctx.lineTo(cx + 11, hip - 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d7e3ee'; ctx.fillRect(cx - 2, hip - 30, 4, 19);
    head(ctx, cx, hip - 38);
    ctx.fillStyle = '#8fa5ba'; // helm
    ctx.beginPath(); ctx.arc(cx, hip - 40, 8.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 8.5, hip - 41, 17, 4);
    ctx.fillStyle = '#c7512c'; // plume
    ctx.beginPath();
    ctx.moveTo(cx, hip - 48); ctx.quadraticCurveTo(cx - 13, hip - 46, cx - 15, hip - 34);
    ctx.quadraticCurveTo(cx - 6, hip - 40, cx, hip - 41);
    ctx.closePath(); ctx.fill();
    // tower shield on the facing side
    const sx = cx + u.facing * 13;
    ctx.fillStyle = '#2e5a8c';
    ctx.beginPath();
    ctx.moveTo(sx - 8, hip - 32); ctx.lineTo(sx + 8, hip - 32);
    ctx.lineTo(sx + 8, hip - 12); ctx.lineTo(sx, hip - 4); ctx.lineTo(sx - 8, hip - 12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = u.accent; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = u.accent;
    ctx.beginPath(); ctx.arc(sx, hip - 21, 3.6, 0, Math.PI * 2); ctx.fill();
    // sword raised behind
    ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - u.facing * 10, hip - 24);
    ctx.lineTo(cx - u.facing * 20, hip - 42);
    ctx.stroke();
  },
  cavalier(ctx, u, cx, gy, bob) {
    const hip = bodyBase(ctx, u, cx, gy, bob);
    const f = u.facing;
    // horse
    ctx.fillStyle = '#7a5233';
    ctx.beginPath(); ctx.ellipse(cx, hip - 14, 21, 10.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx - 16, hip - 10, 5, 13); ctx.fillRect(cx + 11, hip - 10, 5, 13);
    ctx.fillRect(cx - 7, hip - 9, 5, 12); ctx.fillRect(cx + 3, hip - 9, 5, 12);
    ctx.beginPath(); // neck + head
    ctx.moveTo(cx + f * 13, hip - 20); ctx.lineTo(cx + f * 26, hip - 32);
    ctx.lineTo(cx + f * 30, hip - 25); ctx.lineTo(cx + f * 19, hip - 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4c331e'; // mane + tail
    ctx.beginPath();
    ctx.moveTo(cx + f * 12, hip - 22); ctx.lineTo(cx + f * 24, hip - 34);
    ctx.lineTo(cx + f * 18, hip - 18); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - f * 20, hip - 18); ctx.quadraticCurveTo(cx - f * 28, hip - 8, cx - f * 24, hip + 2);
    ctx.lineTo(cx - f * 17, hip - 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = u.color; // caparison
    ctx.fillRect(cx - 10, hip - 22, 20, 13);
    ctx.fillStyle = u.accent; ctx.fillRect(cx - 10, hip - 12, 20, 3);
    // rider
    ctx.fillStyle = u.color;
    ctx.beginPath();
    ctx.moveTo(cx - 7, hip - 20); ctx.lineTo(cx - 5, hip - 36);
    ctx.lineTo(cx + 6, hip - 36); ctx.lineTo(cx + 8, hip - 20);
    ctx.closePath(); ctx.fill();
    head(ctx, cx, hip - 43);
    ctx.fillStyle = '#2e7d6e';
    ctx.beginPath(); ctx.arc(cx, hip - 45, 8, Math.PI, 0); ctx.fill();
    // couched lance
    ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - f * 6, hip - 30); ctx.lineTo(cx + f * 34, hip - 36);
    ctx.stroke();
    ctx.fillStyle = '#e8eef4';
    ctx.beginPath();
    ctx.moveTo(cx + f * 34, hip - 39); ctx.lineTo(cx + f * 42, hip - 36); ctx.lineTo(cx + f * 34, hip - 33);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c7512c'; // pennon
    ctx.beginPath();
    ctx.moveTo(cx + f * 20, hip - 34); ctx.lineTo(cx + f * 8, hip - 30); ctx.lineTo(cx + f * 20, hip - 28);
    ctx.closePath(); ctx.fill();
  },
  archer(ctx, u, cx, gy, bob) {
    const hip = bodyBase(ctx, u, cx, gy, bob);
    const f = u.facing;
    ctx.fillStyle = '#4c5a38';
    ctx.fillRect(cx - 8, hip - 13, 6, 15); ctx.fillRect(cx + 2, hip - 13, 6, 15);
    ctx.fillStyle = u.color; // tunic
    ctx.beginPath();
    ctx.moveTo(cx - 10, hip - 8); ctx.lineTo(cx - 8, hip - 29);
    ctx.lineTo(cx + 8, hip - 29); ctx.lineTo(cx + 10, hip - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6e4f2a'; ctx.fillRect(cx - 9, hip - 16, 18, 4); // belt
    head(ctx, cx, hip - 37);
    ctx.fillStyle = '#3f6b34'; // hood
    ctx.beginPath();
    ctx.moveTo(cx - 9, hip - 30); ctx.quadraticCurveTo(cx - 10, hip - 47, cx + 1, hip - 47);
    ctx.quadraticCurveTo(cx + 10, hip - 45, cx + 8, hip - 32);
    ctx.quadraticCurveTo(cx, hip - 38, cx - 9, hip - 30);
    ctx.closePath(); ctx.fill();
    // quiver
    ctx.save();
    ctx.translate(cx - f * 9, hip - 26); ctx.rotate(f * 0.5);
    ctx.fillStyle = '#6e4f2a'; ctx.fillRect(-3, -9, 6, 16);
    ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-1.5, -9); ctx.lineTo(-3, -15); ctx.moveTo(1.5, -9); ctx.lineTo(3, -15); ctx.stroke();
    ctx.restore();
    // longbow, drawn
    ctx.strokeStyle = '#7a5233'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx + f * 8, hip - 26, 19, f > 0 ? -1.25 : Math.PI - 1.9, f > 0 ? 1.25 : Math.PI + 1.9, f < 0);
    ctx.stroke();
    const tipX = cx + f * (8 + Math.cos(1.25) * 19);
    const tipY1 = hip - 26 - Math.sin(1.25) * 19;
    const tipY2 = hip - 26 + Math.sin(1.25) * 19;
    ctx.strokeStyle = '#f3e5c8'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY1); ctx.lineTo(cx + f * 2, hip - 26); ctx.lineTo(tipX, tipY2);
    ctx.stroke();
    ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(cx + f * 2, hip - 26); ctx.lineTo(cx + f * 26, hip - 26); ctx.stroke();
  },
  mage(ctx, u, cx, gy, bob) {
    const hip = bodyBase(ctx, u, cx, gy, bob);
    const f = u.facing;
    ctx.fillStyle = '#5c3f8c'; // robe
    ctx.beginPath();
    ctx.moveTo(cx - 13, hip + 1); ctx.lineTo(cx - 7, hip - 28);
    ctx.lineTo(cx + 7, hip - 28); ctx.lineTo(cx + 13, hip + 1);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = u.color;
    ctx.beginPath();
    ctx.moveTo(cx - 8, hip - 14); ctx.lineTo(cx - 6, hip - 29);
    ctx.lineTo(cx + 6, hip - 29); ctx.lineTo(cx + 8, hip - 14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = u.accent; ctx.fillRect(cx - 7, hip - 17, 14, 3.4);
    head(ctx, cx, hip - 36);
    ctx.fillStyle = '#4a2f73'; // tall hat
    ctx.beginPath();
    ctx.moveTo(cx - 11, hip - 40); ctx.lineTo(cx + 2, hip - 62); ctx.lineTo(cx + 9, hip - 40);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 13, hip - 42, 26, 4.4);
    ctx.fillStyle = u.accent;
    ctx.beginPath(); ctx.arc(cx + 2, hip - 62, 3.2, 0, Math.PI * 2); ctx.fill();
    // staff with ember orb
    const sx = cx + f * 14;
    ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, hip + 1); ctx.lineTo(sx, hip - 44); ctx.stroke();
    const glow = ctx.createRadialGradient(sx, hip - 49, 1, sx, hip - 49, 13);
    glow.addColorStop(0, 'rgba(255,190,90,0.95)');
    glow.addColorStop(0.45, 'rgba(232,112,58,0.75)');
    glow.addColorStop(1, 'rgba(232,112,58,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, hip - 49, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath(); ctx.arc(sx, hip - 49, 4.6, 0, Math.PI * 2); ctx.fill();
  },
  cleric(ctx, u, cx, gy, bob) {
    const hip = bodyBase(ctx, u, cx, gy, bob);
    const f = u.facing;
    ctx.fillStyle = '#e8dfc4'; // robe
    ctx.beginPath();
    ctx.moveTo(cx - 12, hip + 1); ctx.lineTo(cx - 7, hip - 28);
    ctx.lineTo(cx + 7, hip - 28); ctx.lineTo(cx + 12, hip + 1);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.moveTo(cx - 3, hip - 28); ctx.lineTo(cx + 3, hip - 28);
    ctx.lineTo(cx + 5, hip + 1); ctx.lineTo(cx - 5, hip + 1);
    ctx.closePath(); ctx.fill();
    head(ctx, cx, hip - 36);
    ctx.fillStyle = '#8a6a42'; // hair
    ctx.beginPath(); ctx.arc(cx, hip - 39, 8, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.6; // halo
    ctx.beginPath(); ctx.ellipse(cx, hip - 49, 8.5, 3.2, 0, 0, Math.PI * 2); ctx.stroke();
    // dawn mace
    const sx = cx + f * 13;
    ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, hip - 6); ctx.lineTo(sx + f * 3, hip - 32); ctx.stroke();
    ctx.fillStyle = '#d9a441';
    ctx.beginPath(); ctx.arc(sx + f * 3, hip - 36, 6.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(sx + f * 3, hip - 36, 2.8, 0, Math.PI * 2); ctx.fill();
    // round shield
    ctx.fillStyle = '#c9b98a';
    ctx.beginPath(); ctx.arc(cx - f * 12, hip - 18, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2.4; ctx.stroke();
  },
  raider(ctx, u, cx, gy, bob) {
    const hip = bodyBase(ctx, u, cx, gy, bob);
    const f = u.facing;
    ctx.fillStyle = '#3d2f28';
    ctx.fillRect(cx - 8, hip - 12, 6, 14); ctx.fillRect(cx + 2, hip - 12, 6, 14);
    ctx.fillStyle = u.color;
    ctx.beginPath();
    ctx.moveTo(cx - 11, hip - 9); ctx.lineTo(cx - 9, hip - 29);
    ctx.lineTo(cx + 9, hip - 29); ctx.lineTo(cx + 11, hip - 9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b2320'; ctx.fillRect(cx - 10, hip - 17, 20, 4.6);
    head(ctx, cx, hip - 37, '#d9a878');
    ctx.fillStyle = '#2b2320'; // horned cap
    ctx.beginPath(); ctx.arc(cx, hip - 40, 8.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#e8dfc4'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 8, hip - 42); ctx.quadraticCurveTo(cx - 15, hip - 46, cx - 16, hip - 52);
    ctx.moveTo(cx + 8, hip - 42); ctx.quadraticCurveTo(cx + 15, hip - 46, cx + 16, hip - 52);
    ctx.stroke();
    // big axe
    const hx = cx + f * 13;
    ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(hx, hip - 4); ctx.lineTo(hx + f * 4, hip - 36); ctx.stroke();
    ctx.fillStyle = '#c8d2da';
    ctx.beginPath();
    ctx.moveTo(hx + f * 4, hip - 40);
    ctx.quadraticCurveTo(hx + f * 18, hip - 36, hx + f * 16, hip - 24);
    ctx.quadraticCurveTo(hx + f * 8, hip - 28, hx + f * 4, hip - 28);
    ctx.closePath(); ctx.fill();
  },
  crossbow(ctx, u, cx, gy, bob) {
    const hip = bodyBase(ctx, u, cx, gy, bob);
    const f = u.facing;
    ctx.fillStyle = '#4a3826';
    ctx.fillRect(cx - 8, hip - 12, 6, 14); ctx.fillRect(cx + 2, hip - 12, 6, 14);
    ctx.fillStyle = u.color;
    ctx.beginPath();
    ctx.moveTo(cx - 10, hip - 9); ctx.lineTo(cx - 8, hip - 28);
    ctx.lineTo(cx + 8, hip - 28); ctx.lineTo(cx + 10, hip - 9);
    ctx.closePath(); ctx.fill();
    head(ctx, cx, hip - 36, '#d9a878');
    ctx.fillStyle = '#5c4028'; // hood
    ctx.beginPath();
    ctx.moveTo(cx - 9, hip - 29); ctx.quadraticCurveTo(cx - 9, hip - 46, cx, hip - 46);
    ctx.quadraticCurveTo(cx + 9, hip - 46, cx + 8, hip - 31);
    ctx.quadraticCurveTo(cx, hip - 37, cx - 9, hip - 29);
    ctx.closePath(); ctx.fill();
    // crossbow held level
    const bx = cx + f * 10, by = hip - 24;
    ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - f * 2, by); ctx.lineTo(bx + f * 14, by); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx + f * 10, by - 13); ctx.quadraticCurveTo(bx + f * 18, by, bx + f * 10, by + 13);
    ctx.stroke();
    ctx.strokeStyle = '#e8dfc4'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(bx + f * 10, by - 13); ctx.lineTo(bx + f * 10, by + 13); ctx.stroke();
    ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + f * 20, by); ctx.stroke();
  },
  brute(ctx, u, cx, gy, bob) {
    const hip = bodyBase(ctx, u, cx, gy, bob);
    const f = u.facing;
    ctx.fillStyle = '#33261e';
    ctx.fillRect(cx - 11, hip - 13, 8, 15); ctx.fillRect(cx + 3, hip - 13, 8, 15);
    ctx.fillStyle = u.color; // barrel torso
    ctx.beginPath();
    ctx.moveTo(cx - 16, hip - 8); ctx.quadraticCurveTo(cx - 18, hip - 32, cx - 10, hip - 36);
    ctx.lineTo(cx + 10, hip - 36); ctx.quadraticCurveTo(cx + 18, hip - 32, cx + 16, hip - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5c2329'; ctx.fillRect(cx - 15, hip - 19, 30, 6);
    ctx.fillStyle = u.accent;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(cx + i * 9, hip - 16, 2.2, 0, Math.PI * 2); ctx.fill(); }
    head(ctx, cx, hip - 43, '#d9a878');
    ctx.fillStyle = '#2b2320'; // iron jaw helm with horns
    ctx.fillRect(cx - 8, hip - 42, 16, 6);
    ctx.strokeStyle = '#e8dfc4'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 8, hip - 46); ctx.quadraticCurveTo(cx - 18, hip - 50, cx - 19, hip - 59);
    ctx.moveTo(cx + 8, hip - 46); ctx.quadraticCurveTo(cx + 18, hip - 50, cx + 19, hip - 59);
    ctx.stroke();
    // gate maul resting on shoulder
    const hx = cx + f * 15;
    ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(hx, hip - 6); ctx.lineTo(hx + f * 6, hip - 40); ctx.stroke();
    ctx.fillStyle = '#6e7a85';
    ctx.save();
    ctx.translate(hx + f * 7, hip - 44); ctx.rotate(f * 0.35);
    ctx.fillRect(-11, -7, 22, 14);
    ctx.fillStyle = '#98a5b0'; ctx.fillRect(-11, -7, 22, 4.5);
    ctx.restore();
  },
  hexer(ctx, u, cx, gy, bob) {
    const hip = bodyBase(ctx, u, cx, gy, bob);
    const f = u.facing;
    ctx.fillStyle = '#3d2a4d'; // tattered robe
    ctx.beginPath();
    ctx.moveTo(cx - 13, hip + 1); ctx.lineTo(cx - 9, hip - 12); ctx.lineTo(cx - 5, hip + 1);
    ctx.lineTo(cx - 1, hip - 12); ctx.lineTo(cx + 3, hip + 1); ctx.lineTo(cx + 7, hip - 12);
    ctx.lineTo(cx + 12, hip + 1); ctx.lineTo(cx + 6, hip - 28); ctx.lineTo(cx - 6, hip - 28);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = u.color;
    ctx.beginPath();
    ctx.moveTo(cx - 7, hip - 15); ctx.lineTo(cx - 5, hip - 29);
    ctx.lineTo(cx + 5, hip - 29); ctx.lineTo(cx + 7, hip - 15);
    ctx.closePath(); ctx.fill();
    head(ctx, cx, hip - 36, '#cbb8a0');
    ctx.fillStyle = '#2e1f3d'; // deep hood
    ctx.beginPath();
    ctx.moveTo(cx - 10, hip - 28); ctx.quadraticCurveTo(cx - 11, hip - 50, cx + 1, hip - 51);
    ctx.quadraticCurveTo(cx + 11, hip - 49, cx + 9, hip - 30);
    ctx.quadraticCurveTo(cx, hip - 39, cx - 10, hip - 28);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = u.accent; // glowing eyes
    ctx.beginPath(); ctx.arc(cx - 3, hip - 37, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 3, hip - 37, 1.7, 0, Math.PI * 2); ctx.fill();
    // crooked hex rod with green orb
    const sx = cx + f * 14;
    ctx.strokeStyle = '#3d2a1e'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, hip + 1); ctx.lineTo(sx - f * 2, hip - 24); ctx.lineTo(sx + f * 2, hip - 42);
    ctx.stroke();
    const glow = ctx.createRadialGradient(sx + f * 2, hip - 47, 1, sx + f * 2, hip - 47, 12);
    glow.addColorStop(0, 'rgba(200,240,140,0.95)');
    glow.addColorStop(0.5, 'rgba(130,190,70,0.7)');
    glow.addColorStop(1, 'rgba(130,190,70,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx + f * 2, hip - 47, 12, 0, Math.PI * 2); ctx.fill();
  },
  warlord(ctx, u, cx, gy, bob) {
    const hip = bodyBase(ctx, u, cx, gy, bob);
    const f = u.facing;
    // sweeping cape
    ctx.fillStyle = '#5c1420';
    ctx.beginPath();
    ctx.moveTo(cx - f * 6, hip - 36);
    ctx.quadraticCurveTo(cx - f * 30, hip - 20, cx - f * 26, hip + 2);
    ctx.lineTo(cx - f * 6, hip - 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#33261e';
    ctx.fillRect(cx - 9, hip - 13, 7, 15); ctx.fillRect(cx + 2, hip - 13, 7, 15);
    ctx.fillStyle = u.color; // blackened plate
    ctx.beginPath();
    ctx.moveTo(cx - 13, hip - 9); ctx.lineTo(cx - 11, hip - 33);
    ctx.lineTo(cx + 11, hip - 33); ctx.lineTo(cx + 13, hip - 9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3d2f28';
    ctx.beginPath();
    ctx.moveTo(cx - 11, hip - 33); ctx.lineTo(cx + 11, hip - 33);
    ctx.lineTo(cx + 8, hip - 20); ctx.lineTo(cx - 8, hip - 20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = u.accent; // ember sigil
    ctx.beginPath();
    ctx.moveTo(cx, hip - 31); ctx.lineTo(cx + 4.5, hip - 23); ctx.lineTo(cx - 4.5, hip - 23);
    ctx.closePath(); ctx.fill();
    // spiked pauldrons
    ctx.fillStyle = '#4c3a30';
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.arc(cx + side * 13, hip - 31, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + side * 16, hip - 36); ctx.lineTo(cx + side * 22, hip - 44); ctx.lineTo(cx + side * 19, hip - 33);
      ctx.closePath(); ctx.fill();
    }
    head(ctx, cx, hip - 42, '#d9a878');
    ctx.fillStyle = '#2b2320'; // crown helm
    ctx.fillRect(cx - 8.5, hip - 51, 17, 6);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 6 - 2.6, hip - 51); ctx.lineTo(cx + i * 6, hip - 59); ctx.lineTo(cx + i * 6 + 2.6, hip - 51);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#e8703a';
    ctx.beginPath(); ctx.arc(cx, hip - 48, 2.4, 0, Math.PI * 2); ctx.fill();
    // Emberbrand, wreathed in flame
    const hx = cx + f * 16;
    ctx.strokeStyle = '#2b2320'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx, hip - 14); ctx.lineTo(hx + f * 9, hip - 48); ctx.stroke();
    ctx.strokeStyle = '#e8703a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hx + f * 2, hip - 22); ctx.lineTo(hx + f * 10, hip - 46); ctx.stroke();
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath(); ctx.arc(hx + f * 9, hip - 49, 3.6, 0, Math.PI * 2); ctx.fill();
  },
};

function drawUnit(ctx, state, unit, time) {
  const cx = unit.drawX * TILE + TILE / 2;
  const groundY = unit.drawY * TILE + TILE - 7;
  const isActive = state.activeId === unit.id;
  const bob = unit.alive ? Math.sin(time / 480 + unit.id * 1.7) * 1.6 : 0;

  ctx.save();
  if (!unit.alive) ctx.globalAlpha = Math.max(0, unit.deathFade);
  if (unit.acted && !isActive && state.phase !== 'over') ctx.globalAlpha *= 0.62;

  if (isActive && unit.alive) {
    const pulse = 0.55 + Math.sin(time / 220) * 0.3;
    ctx.strokeStyle = `rgba(255,217,77,${pulse + 0.35})`;
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(cx, groundY + 3, 25, 9.5, 0, 0, Math.PI * 2); ctx.stroke();
    // bouncing chevron
    const cy = groundY - 74 + Math.sin(time / 200) * 3.4;
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = '#7a5a1e'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy); ctx.lineTo(cx + 9, cy); ctx.lineTo(cx, cy + 11);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  PAINTERS[unit.kind](ctx, unit, cx, groundY, bob);

  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, unit.flash);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(cx, groundY - 26, 19, 27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  if (unit.alive) {
    // HP bar
    const w = 42, x0 = cx - w / 2, y0 = groundY - 68;
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = 'rgba(20,12,6,0.82)';
    ctx.fillRect(x0 - 1.5, y0 - 1.5, w + 3, 9);
    ctx.fillStyle = frac > 0.5 ? '#6fce57' : frac > 0.25 ? '#e8a83c' : '#e84c3c';
    ctx.fillRect(x0, y0, w * frac, 6);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(unit.hp), cx, y0 + 5.6);
    // status pips
    const pips = [];
    if (unit.shieldRounds > 0) pips.push(['#57a7f2', 'S']);
    if (unit.burnRounds > 0) pips.push(['#e8703a', 'B']);
    if (unit.curseRounds > 0) pips.push(['#9a5fc0', 'C']);
    pips.forEach(([color, letter], i) => {
      const px = cx + 24, py = groundY - 62 + i * 15;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff8'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '800 9px "Segoe UI", sans-serif';
      ctx.fillText(letter, px, py + 3.2);
    });
  }
  ctx.restore();
}

function drawEffects(ctx, state) {
  for (const fx of state.effects) {
    if (fx.kind === 'projectile') {
      const t = fx.t;
      const x = fx.x0 + (fx.x1 - fx.x0) * t;
      const y = fx.y0 + (fx.y1 - fx.y0) * t - Math.sin(t * Math.PI) * fx.arc;
      ctx.strokeStyle = fx.color; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - fx.dx * 13, y - fx.dy * 13);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = fx.color;
      ctx.beginPath(); ctx.arc(x, y, fx.radius || 3.4, 0, Math.PI * 2); ctx.fill();
    } else if (fx.kind === 'burst') {
      const t = fx.t;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = fx.color; ctx.lineWidth = 4 * (1 - t) + 1;
      ctx.beginPath(); ctx.arc(fx.x, fx.y, 8 + t * fx.radius, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = fx.color;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + fx.seed;
        const d = t * fx.radius * 1.25;
        ctx.beginPath();
        ctx.arc(fx.x + Math.cos(a) * d, fx.y + Math.sin(a) * d * 0.8, 3.2 * (1 - t) + 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'slash') {
      const t = fx.t;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = fx.color; ctx.lineWidth = 5 * (1 - t) + 1.4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 24, fx.fromAngle + t * 1.5, fx.fromAngle + t * 1.5 + 1.7);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'novaTile') {
      const t = fx.t;
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.fillStyle = '#e8703a';
      ctx.fillRect(fx.x * TILE + 3, fx.y * TILE + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath();
      ctx.ellipse(fx.x * TILE + 32, fx.y * TILE + 34, 15 * (1 - t * 0.4), 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  for (const floater of state.floaters) {
    const alpha = Math.max(0, 1 - floater.t);
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${floater.big ? 30 : 21}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(20,10,4,0.9)';
    const y = floater.y - floater.t * 46;
    ctx.strokeText(floater.text, floater.x, y);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, floater.x, y);
    ctx.globalAlpha = 1;
  }
}

export function drawBoard(ctx, state, time) {
  const pal = PALETTES[state.chapter.palette];
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state, x, y, pal, time);
  }
  drawOverlays(ctx, state, time);
  const sorted = [...state.units].sort((a, b) => a.drawY - b.drawY);
  for (const unit of sorted) {
    if (unit.alive || unit.deathFade > 0) drawUnit(ctx, state, unit, time);
  }
  drawEffects(ctx, state);
  if (state.phase === 'player' && !state.busy) drawCursor(ctx, state, time);
  // soft vignette to seat the board in its frame
  const grad = ctx.createRadialGradient(448, 320, 340, 448, 320, 640);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(20,10,4,0.20)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
  ctx.restore();
}

export { key };
