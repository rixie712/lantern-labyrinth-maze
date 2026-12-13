// Level themes: each deeper level re-skins the labyrinth and tightens the
// par time, so mazes get harder for a reason, not just bigger.
// Walls are deep and saturated, floors a lighter stone, so corridors read
// instantly even shrunk to a thumbnail.
export const LEVEL_THEMES = [
  // Indigo library stone against warm parchment floors and gold trim.
  { name: "The Sunken Library", wall: "#252c66", wallTop: "#7d8fe0", floor: "#b98a52", floorAlt: "#a57944", carpet: "#7a2e4d", accent: "#ffc94d" },
  // Deep moss walls, sandy stone paths, teal-green carpet runners.
  { name: "Mosslight Tunnels", wall: "#123f2c", wallTop: "#4dbb8a", floor: "#b39a5e", floorAlt: "#a0874d", carpet: "#1d6b5a", accent: "#a8ffb0" },
  // Charred ember walls over glowing copper-toned stone.
  { name: "The Ember Vaults", wall: "#431d26", wallTop: "#e08a4a", floor: "#c0854a", floorAlt: "#a96f3a", carpet: "#8a2f2b", accent: "#ffb52e" },
  // Midnight-ice walls with pale frost floors and a sapphire runner.
  { name: "Frostbound Halls", wall: "#173d63", wallTop: "#7fc9e8", floor: "#9fc3d4", floorAlt: "#88aec2", carpet: "#2b4d8f", accent: "#7df0ff" },
  // Violet crystal walls, warm amber floors, plum carpet.
  { name: "The Violet Deep", wall: "#2f1763", wallTop: "#a67fe8", floor: "#bb8c58", floorAlt: "#a57947", carpet: "#5e2a72", accent: "#e08aff" },
];

export function themeForLevel(level) {
  return LEVEL_THEMES[(level - 1) % LEVEL_THEMES.length];
}

// Par time from the true solution length: beat it for a time bonus.
export function parTimeSeconds(solutionLength, level) {
  return Math.round(solutionLength * 0.55 + 20 + level * 4);
}

export function levelScoreBonus({ seconds, moves, gems, heartsLeft, par }) {
  const timeBonus = Math.max(0, Math.round((par - seconds) * 10));
  const heartBonus = heartsLeft * 150;
  const gemBonus = gems * 100;
  return { timeBonus, heartBonus, gemBonus, total: 500 + timeBonus + heartBonus + gemBonus };
}

export function starsForRun(seconds, moves, solutionLength, par) {
  let stars = 1;
  if (seconds <= par) stars++;
  if (moves <= solutionLength * 1.6) stars++;
  return stars;
}
