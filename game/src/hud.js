// HUD wiring: the timed, counted run — level, clock, moves, keys, hearts,
// gems, score — plus the objective line and toast messages.
export function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return minutes + ":" + rest.toFixed(1).padStart(4, "0");
}

export class Hud {
  constructor() {
    this.el = {};
    for (const id of [
      "hud-level", "hud-time", "hud-moves", "hud-keys", "hud-hearts",
      "hud-gems", "hud-score", "map-explored", "objective-text",
      "exit-compass", "toast", "best-level",
    ]) {
      this.el[id] = document.getElementById(id);
    }
    this.toastTimer = null;
  }

  update(state) {
    const { maze, player, fog } = state;
    this.el["hud-level"].textContent = maze.level;
    this.el["hud-time"].textContent = formatTime(state.elapsed);
    this.el["hud-moves"].textContent = player.moves;
    this.el["hud-keys"].textContent = state.keysFound + "/" + maze.keys.length;
    this.el["hud-hearts"].textContent = "♥".repeat(state.hearts) + "♡".repeat(Math.max(0, 3 - state.hearts));
    this.el["hud-gems"].textContent = state.gemsCollected;
    this.el["hud-score"].textContent = state.score;
    this.el["map-explored"].textContent = fog.exploredPercent() + "% explored";
    this.el["best-level"].textContent = state.bestLevel;
    this.el["objective-text"].textContent = objectiveFor(state);
    this.el["exit-compass"].textContent = compassLabel(state);
  }

  toast(message) {
    const el = this.el["toast"];
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
  }
}

export function objectiveFor(state) {
  const { maze } = state;
  const keysLeft = maze.keys.filter((k) => !k.taken).length;
  if (state.keysHeld > 0) return "🗝 Key in hand — unlock the golden door!";
  if (keysLeft > 0) {
    return `Find ${keysLeft} golden key${keysLeft > 1 ? "s" : ""}, then reach the EXIT ★.`;
  }
  return "All doors open — reach the EXIT ★ portal!";
}

// An edge compass so the way out is always marked, even off-screen.
export function compassLabel(state) {
  const dx = state.maze.exit.x - state.player.x;
  const dy = state.maze.exit.y - state.player.y;
  const distance = Math.abs(dx) + Math.abs(dy);
  if (distance === 0) return "EXIT ★ HERE!";
  const arrows = ["➜", "⬊", "⬇", "⬋", "⬅", "⬉", "⬆", "⬈"];
  const angle = Math.atan2(dy, dx);
  const index = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
  return `EXIT ${arrows[index]} ${distance} steps`;
}
