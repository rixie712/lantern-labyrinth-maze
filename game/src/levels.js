// Level themes: each deeper level re-skins the labyrinth and tightens the
// par time, so mazes get harder for a reason, not just bigger.
// Walls are deep and saturated, floors a lighter stone, so corridors read
// instantly even shrunk to a thumbnail.
export const LEVEL_THEMES = [
  { name: "The Sunken Library", wall: "#1e2a5e", wallTop: "#5a6fc0", floor: "#3d4c94", accent: "#ffc94d" },
  { name: "Mosslight Tunnels", wall: "#143d2c", wallTop: "#45a37f", floor: "#2f7355", accent: "#a8ffb0" },
  { name: "The Ember Vaults", wall: "#3d1a24", wallTop: "#c06a3a", floor: "#7a4a30", accent: "#ffb52e" },
  { name: "Frostbound Halls", wall: "#14334d", wallTop: "#5aa8c0", floor: "#2f6b8a", accent: "#7df0ff" },
  { name: "The Violet Deep", wall: "#25124d", wallTop: "#7f5ac0", floor: "#4d348a", accent: "#e08aff" },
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
