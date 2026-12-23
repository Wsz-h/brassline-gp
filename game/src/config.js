export const GAME_NAME = 'BRASSLINE GP';
export const LAPS_TO_WIN = 3;
export const WORLD_UNITS_PER_KILOMETRE = 1000;
export const GRID_SPACING = 5.4;
export const TRACK_EDGE = 8.2;

export const CIRCUITS = [
  {
    id: 'gearwater',
    name: 'GEARWATER QUAY',
    subtitle: 'A harbour built on the hour hand',
    setting: 'BRASSLINE HARBOUR',
    points: [
      [-57, -20], [-42, -37], [-13, -43], [20, -38], [46, -27],
      [55, -10], [39, 1], [24, 9], [34, 24], [50, 33],
      [38, 44], [9, 48], [-19, 41], [-39, 29], [-51, 10], [-35, -2],
    ],
    palette: {
      sky: 0x9ec8c5,
      horizon: 0xeabf8c,
      ground: 0x173c39,
      road: 0x30343a,
      trim: 0xf5bf64,
      water: 0x327b7a,
      flora: [0x799c73, 0xb1aa77, 0x688675],
    },
  },
  {
    id: 'glassgarden',
    name: 'THE GLASS GARDEN',
    subtitle: 'Keep your tyres on the sunlit side',
    setting: 'CLOCKMAKER’S CONSERVATORY',
    points: [
      [-54, -26], [-33, -39], [-5, -39], [19, -27], [38, -36],
      [53, -20], [47, 1], [32, 14], [51, 28], [37, 44],
      [11, 40], [-3, 25], [-18, 42], [-42, 35], [-53, 14], [-38, -1],
    ],
    palette: {
      sky: 0xc9d6d0,
      horizon: 0xe8c99a,
      ground: 0x3b4b37,
      road: 0x34353a,
      trim: 0xe7d396,
      water: 0x77aaa0,
      flora: [0x82a473, 0xb2bd82, 0x638d75],
    },
  },
  {
    id: 'moonvault',
    name: 'MOONVAULT RUN',
    subtitle: 'A silver shortcut over open water',
    setting: 'THE CELESTIAL DRY DOCK',
    points: [
      [-58, -17], [-42, -33], [-12, -40], [13, -35], [38, -42],
      [53, -25], [48, -6], [33, 5], [42, 23], [52, 35],
      [30, 45], [5, 39], [-11, 25], [-34, 39], [-52, 27], [-48, 8], [-34, -4],
    ],
    palette: {
      sky: 0x445b76,
      horizon: 0xe8a97a,
      ground: 0x1b303f,
      road: 0x2e323b,
      trim: 0xd9b77a,
      water: 0x38577b,
      flora: [0x607873, 0x9a8d70, 0x466a6e],
    },
  },
];

export const RACERS = [
  { name: 'YOU',    pilot: 'PIP PENDULUM', color: 0xeeba57, accent: 0x3b7380, style: 'pilot', rating: 0.91 },
  { name: 'MERCY',  pilot: 'MERCY MINT',   color: 0xe57d65, accent: 0xf4d68a, style: 'grip',  rating: 0.87 },
  { name: 'TICK',   pilot: 'TICK TIDAL',   color: 0x5fb3b0, accent: 0xf0b55f, style: 'draft', rating: 0.85 },
  { name: 'ORBIT',  pilot: 'ORBIT OWL',    color: 0x9488d4, accent: 0xdcd9ec, style: 'drift', rating: 0.84 },
  { name: 'BRIO',   pilot: 'BRIO BEETLE',  color: 0xd6a644, accent: 0x593d37, style: 'steady',rating: 0.82 },
  { name: 'LILT',   pilot: 'LILT LAPWING', color: 0x7eb47d, accent: 0xe4d4a1, style: 'rival', rating: 0.81 },
  { name: 'KETTLE', pilot: 'KETTLE STEAM', color: 0x6886ae, accent: 0xeab872, style: 'boost', rating: 0.80 },
  { name: 'WICK',   pilot: 'WICK CLOCK',   color: 0xe39b66, accent: 0x8d504f, style: 'rival', rating: 0.78 },
];

export const ITEMS = [
  { id: 'spring', icon: '↗', name: 'SPRING COIL', detail: 'A clean, sustained burst of speed', rarity: 'common', color: '#edc165' },
  { id: 'tidal', icon: '◈', name: 'TIDAL LENS', detail: 'Catch a slipstream from the pack', rarity: 'uncommon', color: '#6abdb9' },
  { id: 'clock', icon: '◷', name: 'SLOW-MOTION', detail: 'Steal a moment from the lead kart', rarity: 'rare', color: '#a698e4' },
  { id: 'steam', icon: '≈', name: 'BRASS FOG', detail: 'Leave a turbulent cloud in your wake', rarity: 'common', color: '#d2dbd3' },
  { id: 'wing', icon: '⌁', name: 'SKIPWIND', detail: 'Glide over the broken wharf', rarity: 'rare', color: '#e9a66d' },
  { id: 'mine', icon: '✣', name: 'CLOCK MITE', detail: 'A tiny, rattling surprise for a rival', rarity: 'uncommon', color: '#e47b65' },
];

export const SHORTCUTS = [
  { at: 0.40, openAt: 0.51, side: -1, name: 'CLOCKHAND CUT' },
  { at: 0.66, openAt: 0.78, side: 1, name: 'GLASSWING FLYOVER' },
];

export function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

export function wrapDistance(value, length) {
  return ((value % length) + length) % length;
}

export function distanceAlongTrack(first, second, length) {
  const difference = Math.abs(first - second);
  return Math.min(difference, length - difference);
}

export function randomAt(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
