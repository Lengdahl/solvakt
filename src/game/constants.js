const arena = 19;
const airTime = 0.66,
  jumpHeight = 1.46;
const waveSeconds = 30,
  wavesPerBoss = 2;
const regions = [
  {
    name: 'Moonlit Shrine',
    art: 'shrine',
    info: 'Dodge eruptions in the maple grove.',
    bosses: ['Bell Keeper', 'Redwing', 'Oni King'],
    power: 1,
    pace: 1,
  },
  {
    name: 'Frostspire',
    art: 'frost',
    info: 'Escape frost circles before they slow you.',
    bosses: ['Rime Stag', 'Snow Harrier', 'Glacier Warden'],
    power: 1.26,
    pace: 1.07,
  },
  {
    name: 'Emberfall',
    art: 'ember',
    info: 'Outrun trails of volcanic fire.',
    bosses: ['Cinder Bull', 'Pyre Kite', 'Ash Tyrant'],
    power: 1.6,
    pace: 1.14,
  },
  {
    name: 'Veilgarden',
    art: 'veil',
    info: 'Find the gaps between blooming spirit seals.',
    bosses: ['Rootbinder', 'Dusk Moth', 'Violet Empress'],
    power: 2,
    pace: 1.21,
  },
];
// The finale is a separate stage, outside the four wave and loot tables.
export const finale = regions.length;
export const stages = [
  ...regions,
  {
    name: 'Skyvault',
    art: 'vault',
    difficulty: 'Mythic',
    info: 'Dodge the Titan’s fireballs at 65% HP. Defeat his healing wardens at 30%.',
    bosses: ['Prism Titan'],
    power: 1,
    pace: 1,
  },
];
const bossCount = regions[0].bosses.length;
const waveCount = wavesPerBoss * bossCount;
const spellColors = ['#ff722b', '#5bffab', '#59caff'];
export {
  spellColors,
  airTime,
  arena,
  jumpHeight,
  regions,
  waveSeconds,
  wavesPerBoss,
  waveCount,
  bossCount,
};

export const orrery = 'orrery';
export const orreryStage = {
  id: orrery,
  bestKey: 'orreryBest',
  name: 'The Orrery',
  art: 'orrery',
  difficulty: 'Mythic+',
  info: 'Duel Veyr, Keeper of Hours, on a celestial clock. Win two guaranteed Legendaries.',
  bosses: ['Veyr'],
};

export const riftfall = 'riftfall';
export const ringDamagePercent = 15;
export const riftWinds =
  'Sun pushes you outward. Moon’s crosswind reverses each time you return. Star pulls you toward Nyra.';
export const riftStage = {
  id: riftfall,
  bestKey: 'riftBest',
  name: 'Riftfall',
  art: 'riftfall',
  difficulty: 'Mythic++',
  info: 'Escape before the islands shatter. Watch your footing. Defeat Nyra for three Legendaries.',
  bosses: ['Nyra'],
};
export const timedDuel = (id) => (id === orrery ? orreryStage : id === riftfall ? riftStage : null);
