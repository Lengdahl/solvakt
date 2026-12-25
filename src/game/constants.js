const arena = 19;

const airTime = 0.66,
  jumpHeight = 1.46;

const regions = [
  {
    name: 'Moonlit Shrine',
    boss: 'Oni King',
    tag: 'The first trial',
    info: 'Survive five waves in the maple grove.',
  },
  {
    name: 'Frostspire',
    boss: 'Glacier Warden',
    tag: 'Frozen peaks',
    info: 'Escape the frost circles before they slow you.',
  },
  {
    name: 'Emberfall',
    boss: 'Ash Tyrant',
    tag: 'Volcanic wastes',
    info: 'Dodge eruptions that follow your path.',
  },
];

const spellColors = ['#ff722b', '#5bffab', '#59caff'];

export { spellColors, airTime, arena, jumpHeight, regions };
