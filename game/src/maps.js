// maps.js — terrain rules and the three campaign chapters of Ember Banner.
// A map is 14 x 10 tiles. Each character is one terrain kind:
//   . plain   F forest   H hill   ~ river   = bridge
//   ^ crag    R road     + fort   * ember vent (chapter III dressing, plain rules)

export const COLS = 14;
export const ROWS = 10;
export const TILE = 64;

export const TERRAIN = {
  '.': { name: 'Meadow', moveCost: 1, defense: 0, evade: 0, passable: true,
         blurb: 'Open ground. No cover, no shelter.' },
  'R': { name: 'Old Road', moveCost: 1, defense: 0, evade: 0, passable: true,
         blurb: 'Firm footing for a fast advance.' },
  'F': { name: 'Pinewood', moveCost: 2, defense: 2, evade: 15, passable: true,
         blurb: 'Costs 2 to enter. +2 defense, foes are 15% likelier to miss you.' },
  'H': { name: 'High Hill', moveCost: 2, defense: 1, evade: 10, passable: true,
         blurb: 'Costs 2 to enter. +1 defense, +10% evade, and +1 range for bows and staves.' },
  '~': { name: 'River', moveCost: 99, defense: 0, evade: 0, passable: false,
         blurb: 'Too deep to wade. Cross at a bridge.' },
  '=': { name: 'Stone Bridge', moveCost: 1, defense: 0, evade: 0, passable: true,
         blurb: 'The only dry crossing — and a killing lane. Hold both ends.' },
  '^': { name: 'Crag', moveCost: 99, defense: 0, evade: 0, passable: false,
         blurb: 'Sheer rock. Nobody climbs this in armor.' },
  '+': { name: 'Watch Fort', moveCost: 1, defense: 3, evade: 20, passable: true,
         blurb: '+3 defense, +20% evade, and mend 4 HP at the start of your turn.' },
  '*': { name: 'Ember Vent', moveCost: 1, defense: 0, evade: 0, passable: true,
         blurb: 'Warm stone over a sleeping fire. Pretty, and harmless.' },
};

export const CHAPTERS = [
  {
    id: 'crossing',
    name: 'Chapter I — The Verdant Crossing',
    shortName: 'Chapter I',
    objective: 'Rout the raiding party.',
    palette: 'verdant',
    intro: 'Raiders have seized the far bank of the Verdant Crossing. ' +
           'Your five banner-bearers must retake the bridge — use the pinewood ' +
           'for cover, and never end a turn standing in the open lane.',
    grid: [
      '..FF....~...F.',
      '.F..HH..~..FF.',
      '....HH..~.....',
      '..F.....=..F..',
      '.RRRRRRRRRRR..',
      '..F.....=.....',
      '.....FF.~..H..',
      '.FF.....~.HH..',
      '....+...~.....',
      '..F.....~..F..',
    ],
    party: [
      { kind: 'knight', x: 2, y: 4 },
      { kind: 'cavalier', x: 1, y: 5 },
      { kind: 'archer', x: 2, y: 6 },
      { kind: 'mage', x: 1, y: 3 },
      { kind: 'cleric', x: 1, y: 6 },
    ],
    foes: [
      { kind: 'raider', x: 10, y: 3 },
      { kind: 'raider', x: 11, y: 5 },
      { kind: 'crossbow', x: 12, y: 4 },
      { kind: 'raider', x: 9, y: 6 },
      { kind: 'hexer', x: 12, y: 7 },
      { kind: 'brute', x: 11, y: 2 },
    ],
  },
  {
    id: 'marsh',
    name: 'Chapter II — Duskfen Ambush',
    shortName: 'Chapter II',
    objective: 'Rout the Duskfen warband.',
    palette: 'duskfen',
    intro: 'The road home runs through Duskfen, and the warband knows it. ' +
           'Crags split the field into two lanes — keep Sera the cleric ' +
           'behind the shield line and let the hills extend your bows.',
    grid: [
      '.FF..^^....FF.',
      '....H^^..F....',
      '..F...^^...H..',
      '.....RRRR.....',
      '.H..R....R..F.',
      '....R.++.R....',
      '.F..R....R..H.',
      '.....RRRR..F..',
      '..H..^^....F..',
      '.FF..^^..HH...',
    ],
    party: [
      { kind: 'knight', x: 1, y: 4 },
      { kind: 'cavalier', x: 1, y: 5 },
      { kind: 'archer', x: 2, y: 3 },
      { kind: 'mage', x: 2, y: 6 },
      { kind: 'cleric', x: 0, y: 4 },
    ],
    foes: [
      { kind: 'raider', x: 11, y: 3 },
      { kind: 'raider', x: 12, y: 5 },
      { kind: 'crossbow', x: 12, y: 2 },
      { kind: 'crossbow', x: 11, y: 7 },
      { kind: 'hexer', x: 13, y: 4 },
      { kind: 'brute', x: 10, y: 5 },
      { kind: 'raider', x: 12, y: 8 },
    ],
  },
  {
    id: 'emberhold',
    name: 'Chapter III — The Emberhold Gate',
    shortName: 'Chapter III',
    objective: 'Defeat Warlord Vex.',
    palette: 'emberhold',
    intro: 'Warlord Vex holds the Emberhold gate with his household guard. ' +
           'The forts on either flank are yours for the taking — anchor ' +
           'there, burn the packed guard with Ember Nova, then finish Vex.',
    grid: [
      '^^...FF....^^.',
      '^..H....H...^.',
      '...F.++++.F...',
      '..*..+..+..*..',
      '.RRRRRRRRRRRR.',
      '..*..+..+..*..',
      '...F.++++.F...',
      '^..H....H...^.',
      '^^...FF....^^.',
      '....*....*....',
    ],
    party: [
      { kind: 'knight', x: 2, y: 4 },
      { kind: 'cavalier', x: 1, y: 5 },
      { kind: 'archer', x: 2, y: 6 },
      { kind: 'mage', x: 1, y: 3 },
      { kind: 'cleric', x: 1, y: 6 },
    ],
    foes: [
      { kind: 'warlord', x: 11, y: 4 },
      { kind: 'brute', x: 10, y: 3 },
      { kind: 'brute', x: 10, y: 5 },
      { kind: 'crossbow', x: 12, y: 2 },
      { kind: 'crossbow', x: 12, y: 6 },
      { kind: 'hexer', x: 12, y: 4 },
      { kind: 'raider', x: 9, y: 4 },
      { kind: 'raider', x: 9, y: 6 },
    ],
  },
];

export function terrainAt(chapter, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[chapter.grid[y][x]];
}

export function terrainCharAt(chapter, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '^';
  return chapter.grid[y][x];
}
