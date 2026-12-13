// units.js — the unit classes of Ember Banner: five banner-bearers you command
// and six kinds of foe. Every class has a distinct silhouette, weapon reach,
// and a signature ability on a cooldown, so positioning and timing combine.

export const CLASSES = {
  // ---- your banner-bearers ----
  knight: {
    title: 'Knight', side: 'ally', glyph: 'K', color: '#3f83c4', accent: '#d9a441',
    hp: 34, atk: 11, def: 6, move: 4, speed: 6, minRange: 1, maxRange: 1, ranged: false,
    weapon: 'Oathblade',
    ability: { id: 'bulwark', name: 'Bulwark', cooldown: 3, target: 'self',
      blurb: 'Shield yourself and adjacent allies: +4 defense until next round.' },
    flavor: 'A wall that walks. Park her on a bridge and the lane is yours.',
  },
  cavalier: {
    title: 'Cavalier', side: 'ally', glyph: 'C', color: '#2e9e8f', accent: '#f3e5c8',
    hp: 30, atk: 12, def: 4, move: 7, speed: 11, minRange: 1, maxRange: 1, ranged: false,
    weapon: 'Banner Lance',
    ability: { id: 'lance-rush', name: 'Lance Rush', cooldown: 3, target: 'foe', minRange: 1, maxRange: 1,
      blurb: 'Strike for +6 damage and knock the foe back one tile.' },
    flavor: 'Seven tiles of thunder. Charge, strike, and be gone before the reply.',
  },
  archer: {
    title: 'Archer', side: 'ally', glyph: 'A', color: '#5d9c46', accent: '#f3e5c8',
    hp: 24, atk: 10, def: 3, move: 5, speed: 9, minRange: 2, maxRange: 3, ranged: true,
    weapon: 'Yew Longbow',
    ability: { id: 'piercing-volley', name: 'Piercing Volley', cooldown: 3, target: 'foe', minRange: 2, maxRange: 4,
      blurb: 'A shot at range 2–4 that ignores terrain defense, +3 damage.' },
    flavor: 'Cannot shoot point-blank. Hills stretch her reach to four tiles.',
  },
  mage: {
    title: 'Ember Mage', side: 'ally', glyph: 'M', color: '#8a5fc0', accent: '#e8703a',
    hp: 22, atk: 13, def: 2, move: 4, speed: 7, minRange: 1, maxRange: 2, ranged: true,
    weapon: 'Ember Staff',
    ability: { id: 'ember-nova', name: 'Ember Nova', cooldown: 4, target: 'tile', minRange: 1, maxRange: 3,
      blurb: 'Blast a plus-shaped area: 9 damage to every foe in it, and set them burning.' },
    flavor: 'Frail, furious, and happiest when foes stand shoulder to shoulder.',
  },
  cleric: {
    title: 'Cleric', side: 'ally', glyph: 'S', color: '#e3d9b8', accent: '#d9a441',
    hp: 25, atk: 7, def: 3, move: 5, speed: 8, minRange: 1, maxRange: 2, ranged: true,
    weapon: 'Dawn Mace',
    ability: { id: 'mend', name: 'Mend', cooldown: 2, target: 'ally', minRange: 0, maxRange: 3,
      blurb: 'Restore 14 HP to an ally within 3 tiles (or herself).' },
    flavor: 'Keeps the banner standing. Every point she mends is a turn you keep.',
  },
  // ---- the foe ----
  raider: {
    title: 'Raider', side: 'foe', glyph: 'R', color: '#b3372e', accent: '#2b2320',
    hp: 26, atk: 10, def: 3, move: 5, speed: 8, minRange: 1, maxRange: 1, ranged: false,
    weapon: 'Notched Axe',
    ability: { id: 'none', name: '—', cooldown: 0, target: 'none', blurb: 'No tricks. Just the axe.' },
    flavor: 'Fast, bold, and brittle when flanked.',
  },
  crossbow: {
    title: 'Crossbowman', side: 'foe', glyph: 'X', color: '#96502e', accent: '#2b2320',
    hp: 22, atk: 10, def: 2, move: 4, speed: 7, minRange: 2, maxRange: 3, ranged: true,
    weapon: 'Iron Crossbow',
    ability: { id: 'none', name: '—', cooldown: 0, target: 'none', blurb: 'Shoots from the second rank.' },
    flavor: 'Deadly at three tiles, helpless with a blade at his throat.',
  },
  brute: {
    title: 'Brute', side: 'foe', glyph: 'B', color: '#7a2e35', accent: '#d9a441',
    hp: 42, atk: 13, def: 5, move: 4, speed: 4, minRange: 1, maxRange: 1, ranged: false,
    weapon: 'Gate Maul',
    ability: { id: 'slam', name: 'Slam', cooldown: 3, target: 'foe', minRange: 1, maxRange: 1,
      blurb: 'A maul swing that also splashes 5 damage onto adjacent allies of the target.' },
    flavor: 'Slow as a siege engine, and hits like one. Do not cluster near him.',
  },
  hexer: {
    title: 'Hexer', side: 'foe', glyph: 'H', color: '#5c3a6e', accent: '#b7e07a',
    hp: 21, atk: 11, def: 2, move: 4, speed: 9, minRange: 1, maxRange: 2, ranged: true,
    weapon: 'Hex Rod',
    ability: { id: 'curse', name: 'Withering Curse', cooldown: 3, target: 'foe', minRange: 1, maxRange: 3,
      blurb: 'Curse a foe: −4 attack for two rounds.' },
    flavor: 'Her curse turns your best blade into a butter knife. Kill her first.',
  },
  warlord: {
    title: 'Warlord', side: 'foe', glyph: 'V', color: '#8c1f28', accent: '#d9a441',
    hp: 52, atk: 15, def: 7, move: 5, speed: 10, minRange: 1, maxRange: 1, ranged: false,
    weapon: 'Emberbrand',
    ability: { id: 'slam', name: 'Slam', cooldown: 3, target: 'foe', minRange: 1, maxRange: 1,
      blurb: 'A maul swing that also splashes 5 damage onto adjacent allies of the target.' },
    flavor: 'Vex of the Emberhold. Flank him, burn him, and never duel him fairly.',
  },
};

// The named cast. Foes get epithets so the log and forecast read like a story.
export const NAMES = {
  knight: 'Maren', cavalier: 'Tobin', archer: 'Wren', mage: 'Ilya', cleric: 'Sera',
};
const FOE_EPITHETS = {
  raider: ['Grim', 'Pike', 'Sallow', 'Mudfoot', 'Carrion'],
  crossbow: ['Bolt', 'Quarrel', 'Longshot'],
  brute: ['Hulda', 'Grond', 'Mastiff'],
  hexer: ['Mother Vetch', 'Old Sibil'],
  warlord: ['Vex'],
};

let nextUnitId = 1;

export function makeUnit(kind, x, y, chapterIndex, foeIndex) {
  const cls = CLASSES[kind];
  const foeBoost = cls.side === 'foe' ? chapterIndex : 0;
  const name = cls.side === 'ally'
    ? NAMES[kind]
    : (FOE_EPITHETS[kind][foeIndex % FOE_EPITHETS[kind].length] || cls.title);
  return {
    id: nextUnitId++,
    kind, name,
    title: cls.title, side: cls.side, glyph: cls.glyph,
    color: cls.color, accent: cls.accent, weapon: cls.weapon,
    x, y, drawX: x, drawY: y,
    level: 1 + chapterIndex,
    maxHp: cls.hp + foeBoost * 3,
    hp: cls.hp + foeBoost * 3,
    atk: cls.atk + foeBoost,
    def: cls.def,
    move: cls.move, speed: cls.speed,
    minRange: cls.minRange, maxRange: cls.maxRange, ranged: cls.ranged,
    ability: cls.ability, abilityCooldown: 0,
    flavor: cls.flavor,
    alive: true, acted: false, hasMoved: false,
    shieldRounds: 0, curseRounds: 0, burnRounds: 0,
    flash: 0, deathFade: 0, facing: cls.side === 'ally' ? 1 : -1,
  };
}

export function resetUnitIds() { nextUnitId = 1; }
