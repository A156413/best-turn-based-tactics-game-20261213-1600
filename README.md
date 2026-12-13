# Ember Banner — Turnbound Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/A156413/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/A156413/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game in static files: no build step,
no network requests, no libraries. Open `game/index.html` in a desktop
browser (or run `node serve.ts` and visit the local address it prints).

Five banner-bearers — Maren the Knight, Tobin the Cavalier, Wren the Archer,
Ilya the Ember Mage, Sera the Cleric — fight a three-chapter campaign:
retake the Verdant Crossing, survive the Duskfen ambush, and break Warlord
Vex at the Emberhold Gate.

## How it plays

- **Initiative turn order**: units act by speed, shown in the strip above
  the board; the active unit is ringed in gold.
- **Move + act**: blue tiles are reachable (forests and hills cost 2, rivers
  and crags block). Click a red foe to move into range and strike in one
  order, or move first and decide after.
- **Battle forecast**: hovering a foe shows exact damage, hit chance, crit
  chance, the counterattack, and *why* — terrain cover, flanking, high
  ground, shields and curses all spelled out before you commit.
- **Flanking & terrain**: allies beside your target add damage and accuracy;
  forests and forts blunt blows (forts also mend), hills stretch bows and
  staves by a tile, bridges are killing lanes.
- **Signature abilities** on cooldowns: Bulwark shield wall, Lance Rush
  knockback, Piercing Volley, Ember Nova area blast, Mend healing — and the
  foes answer with slams and withering curses.
- **Enemy AI** weighs expected damage, kills, wounded targets, cover and
  the counterattack it would eat, using the same forecast math you see.
- Keyboard and mouse: arrows/WASD cursor, Enter confirm, Q ability,
  E wait, Esc cancel, M sound, H help. Sound is synthesized in WebAudio;
  there are no audio or image assets at all — every unit and tile is drawn
  in code.

## Layout

- `game/index.html`, `game/styles.css` — page and war-table theme
- `game/src/maps.js` — terrain rules and the three chapters
- `game/src/units.js` — the eleven unit classes and their abilities
- `game/src/rules.js` — movement, weapon reach, damage forecast
- `game/src/ai.js` — enemy activation planning
- `game/src/render.js` — canvas terrain, overlays, unit silhouettes, effects
- `game/src/audio.js` — synthesized sound effects
- `game/src/main.js` — campaign flow, orders, HUD, input, screenshot scenes
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes
  the dossier with the kit's `vendor/makefun-game.ts`)
- `screenshots/` — four real renders (`?shot=cover|nova|enemy|victory`)

MIT licensed; see `LICENSE`.

---
<sub>Entered on [make.fun](https://make.fun/?ref=vr99z7h1&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
