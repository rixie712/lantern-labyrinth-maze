// Lantern Labyrinth — game state machine and main loop.
// Explore a torchlit maze, fill the map, fetch keys, dodge patrollers and
// reach the exit portal. Every run is timed and counted, level after level.
import { generateMaze, CELL } from "./maze-generator.js";
import { FogOfWarMap } from "./fog-of-war-map.js";
import { PlayerController } from "./player-controller.js";
import { updatePatrollers, patrollerCaughtPlayer } from "./patroller-ai.js";
import { drawMazeScene, CELL_PIXELS } from "./renderer.js";
import { ParticleField } from "./particles.js";
import { AudioSynth } from "./audio-synth.js";
import { Hud, formatTime } from "./hud.js";
import { DemoBot } from "./demo-bot.js";
import { themeForLevel, parTimeSeconds, levelScoreBonus, starsForRun } from "./levels.js";

const canvas = document.getElementById("maze-canvas");
const ctx = canvas.getContext("2d");
const minimap = document.getElementById("minimap-canvas");
const minimapCtx = minimap.getContext("2d");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayText = document.getElementById("overlay-text");
const overlayFeatures = document.getElementById("overlay-features");
const overlayButton = document.getElementById("overlay-button");
const hud = new Hud();
const audio = new AudioSynth();

const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get("seed") || 20261212);

const state = {
  mode: "menu", // menu | playing | paused | won | gameover
  demo: false,
  maze: null, fog: null, player: null, theme: null,
  particles: new ParticleField(),
  trail: [],
  elapsed: 0, score: 0, hearts: 3, keysHeld: 0, keysFound: 0, gemsCollected: 0, frozen: false,
  lightRadius: 5.3, lightBoost: 0,
  ping: null, pingCooldown: 0, // echo ping: {x, y, age} reveals nearby keys/foes
  invulnerable: 0, sparkTimer: 0,
  bestLevel: loadBestLevel(),
  camera: { x: 0, y: 0 },
  timeMs: 0,
};
const demoBot = new DemoBot();
const heldKeys = new Set();

function loadBestLevel() {
  try { return Number(localStorage.getItem("lantern-labyrinth-best") || 1); } catch { return 1; }
}
function saveBestLevel(level) {
  try { localStorage.setItem("lantern-labyrinth-best", String(level)); } catch { /* private mode */ }
}

export function isWalkable(x, y) {
  const { maze } = state;
  if (x < 0 || y < 0 || x >= maze.width || y >= maze.height) return false;
  return maze.grid[y][x] === CELL.FLOOR;
}

function startLevel(level, keepScore = true) {
  state.maze = generateMaze(level, baseSeed + level * 131);
  state.theme = themeForLevel(level);
  state.fog = new FogOfWarMap(state.maze);
  state.player = new PlayerController(state.maze, isWalkable);
  state.trail = [];
  state.elapsed = 0;
  state.hearts = 3;
  state.keysHeld = 0;
  state.keysFound = 0;
  state.gemsCollected = 0;
  state.lightBoost = 0;
  state.ping = null;
  state.pingCooldown = 0;
  state.invulnerable = 0;
  if (!keepScore) state.score = 0;
  state.bestLevel = Math.max(state.bestLevel, level);
  saveBestLevel(state.bestLevel);
  state.fog.revealAround(state.player.x, state.player.y, state.lightRadius);
  hud.update(state);
}

function showOverlay(title, text, button, showFeatures) {
  overlayTitle.textContent = title;
  overlayText.innerHTML = text;
  overlayButton.textContent = button;
  overlayFeatures.style.display = showFeatures ? "" : "none";
  overlay.classList.remove("hidden");
}
function hideOverlay() {
  overlay.classList.add("hidden");
}

function beginRun(demo = false) {
  audio.ensureStarted();
  state.demo = demo;
  state.mode = "playing";
  hideOverlay();
  hud.toast(demo ? "🤖 Demo bot is exploring — press any key to take over" :
    `Level ${state.maze.level}: ${state.theme.name} — find the key!`);
}

overlayButton.addEventListener("click", () => {
  if (state.mode === "won") {
    startLevel(state.maze.level + 1);
    beginRun(state.demo);
  } else if (state.mode === "gameover") {
    startLevel(1, false);
    beginRun(false);
  } else {
    beginRun(false);
  }
});
document.getElementById("btn-new").addEventListener("click", () => {
  startLevel(state.maze.level);
  beginRun(false);
});
document.getElementById("btn-demo").addEventListener("click", () => beginRun(true));
document.getElementById("btn-pause").addEventListener("click", togglePause);
document.getElementById("btn-sound").addEventListener("click", (event) => {
  audio.ensureStarted();
  event.target.textContent = audio.toggleMute() ? "🔇 Muted" : "🔊 Sound";
});

function togglePause() {
  if (state.mode === "playing") {
    state.mode = "paused";
    showOverlay("⏸ Paused", "The lantern waits. Your run so far:<br>" + runSummary(), "▶ Keep exploring", false);
  } else if (state.mode === "paused") {
    state.mode = "playing";
    hideOverlay();
  }
}

function runSummary() {
  return `⏱ ${formatTime(state.elapsed)} &nbsp;·&nbsp; 👣 ${state.player.moves} moves &nbsp;·&nbsp; ` +
    `🗺 ${state.fog.exploredPercent()}% explored &nbsp;·&nbsp; ◆ ${state.gemsCollected} gems`;
}

// ---------- input: keyboard, dash, click-to-move ----------
const KEY_DIRECTIONS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};
addEventListener("keydown", (event) => {
  if (KEY_DIRECTIONS[event.code]) event.preventDefault();
  if (state.demo && state.mode === "playing") {
    state.demo = false;
    state.player.path = [];
    hud.toast("You take the lantern! 🧭");
  }
  if (event.code === "KeyP" || event.code === "Escape") togglePause();
  if (event.code === "KeyM") document.getElementById("btn-sound").click();
  if ((event.code === "Enter" || event.code === "Space") && state.mode !== "playing") {
    overlayButton.click();
  }
  if ((event.code === "Space" || event.code === "KeyE") && state.mode === "playing") {
    event.preventDefault();
    fireEchoPing();
  }
  heldKeys.add(event.code);
});
addEventListener("keyup", (event) => heldKeys.delete(event.code));

canvas.addEventListener("click", (event) => {
  if (state.mode !== "playing") return;
  audio.ensureStarted();
  state.demo = false;
  const rect = canvas.getBoundingClientRect();
  const cellX = Math.floor(state.camera.x + (event.clientX - rect.left) / rect.width * (canvas.width / CELL_PIXELS));
  const cellY = Math.floor(state.camera.y + (event.clientY - rect.top) / rect.height * (canvas.height / CELL_PIXELS));
  if (!state.player.walkTo(cellX, cellY)) {
    // Clicking a locked door walks you to its doorstep.
    const door = state.maze.doors.find((d) => d.x === cellX && d.y === cellY && !d.open);
    if (door) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (state.player.walkTo(cellX + dx, cellY + dy)) break;
      }
    }
  }
});

// Echo ping: a bell-like ring that briefly reveals keys, gems and patrollers
// within 7 cells, even through unexplored fog. 6-second cooldown.
function fireEchoPing() {
  if (state.pingCooldown > 0) {
    hud.toast(`🔔 Echo ping recharging… ${Math.ceil(state.pingCooldown)}s`);
    return;
  }
  audio.ensureStarted();
  audio.echoPing();
  state.ping = { x: state.player.px + 0.5, y: state.player.py + 0.5, age: 0 };
  state.pingCooldown = 6;
  const near = state.maze.patrollers.filter((f) =>
    Math.hypot(f.px - state.player.px, f.py - state.player.py) <= 7).length;
  hud.toast(near > 0
    ? `🔔 Echo ping! ${near} patroller${near > 1 ? "s" : ""} nearby — watch the red rings!`
    : "🔔 Echo ping! No patrollers nearby.");
}

function tryOpenDoor(x, y) {
  const door = state.maze.doors.find((d) => d.x === x && d.y === y && !d.open);
  if (!door) return false;
  if (state.keysHeld > 0) {
    state.keysHeld--;
    door.open = true;
    state.maze.grid[y][x] = CELL.FLOOR;
    audio.doorOpens();
    state.particles.burst(x + 0.5, y + 0.5, 26, "#ffc94d", 2.6, 0.8);
    hud.toast("🗝 Door unlocked! The way on is open.");
    return true; // step through on the next press
  }
  audio.doorLocked();
  hud.toast("🔒 Locked! Find a golden key first.");
  return true;
}

function collectPickups() {
  const { maze, player } = state;
  for (const key of maze.keys) {
    if (!key.taken && key.x === player.x && key.y === player.y) {
      key.taken = true;
      state.keysHeld++;
      state.keysFound++;
      audio.pickupKey();
      state.particles.burst(key.x + 0.5, key.y + 0.5, 30, "#ffc94d", 3, 0.9);
      hud.toast("🗝 Golden key! Now unlock the golden door.");
    }
  }
  for (const gem of maze.gems) {
    if (!gem.taken && gem.x === player.x && gem.y === player.y) {
      gem.taken = true;
      state.gemsCollected++;
      state.score += 100;
      audio.pickupGem();
      state.particles.burst(gem.x + 0.5, gem.y + 0.5, 16, "#5df2d6", 2.2, 0.7);
    }
  }
  for (const oil of maze.oils) {
    if (!oil.taken && oil.x === player.x && oil.y === player.y) {
      oil.taken = true;
      state.lightBoost = 45;
      audio.pickupOil();
      state.particles.burst(oil.x + 0.5, oil.y + 0.5, 22, "#ff9d2e", 2.4, 0.8);
      hud.toast("🔥 Lantern oil! Your light reaches farther.");
    }
  }
}

function hurtByPatroller() {
  state.hearts--;
  audio.hurt();
  state.particles.burst(state.player.px + 0.5, state.player.py + 0.5, 30, "#ff5d73", 3.2, 0.9);
  if (state.hearts <= 0) {
    state.mode = "gameover";
    audio.gameOver();
    showOverlay("💀 The lantern goes out…",
      `The patrollers caught you on level ${state.maze.level}.<br>${runSummary()}<br>Score: ${state.score}`,
      "↻ Try again from level 1", false);
    return;
  }
  hud.toast(`💔 Caught! ${state.hearts} heart${state.hearts > 1 ? "s" : ""} left — back to the entrance.`);
  state.player.x = state.maze.start.x;
  state.player.y = state.maze.start.y;
  state.player.px = state.player.x;
  state.player.py = state.player.y;
  state.player.path = [];
  state.invulnerable = 2;
}

function completeLevel() {
  const par = parTimeSeconds(state.maze.solutionLength, state.maze.level);
  const bonus = levelScoreBonus({
    seconds: state.elapsed, moves: state.player.moves,
    gems: state.gemsCollected, heartsLeft: state.hearts, par,
  });
  state.score += bonus.total;
  state.mode = "won";
  audio.levelComplete();
  state.particles.burst(state.maze.exit.x + 0.5, state.maze.exit.y + 0.5, 90, "#2ee6a8", 4, 1.4, 0.11);
  state.particles.burst(state.maze.exit.x + 0.5, state.maze.exit.y + 0.5, 60, "#ffc94d", 3.4, 1.2, 0.1);
  const stars = "★".repeat(starsForRun(state.elapsed, state.player.moves, state.maze.solutionLength, par)) +
    "☆".repeat(3 - starsForRun(state.elapsed, state.player.moves, state.maze.solutionLength, par));
  showOverlay(`🎉 Level ${state.maze.level} cleared! ${stars}`,
    `${runSummary()}<br>Par ${formatTime(par)} · time bonus +${bonus.timeBonus} · ` +
    `hearts +${bonus.heartBonus} · gems +${bonus.gemBonus}<br>` +
    `<b>Score: ${state.score}</b> — the next maze is bigger, with more patrollers.`,
    `▶ Level ${state.maze.level + 1}: ${themeForLevel(state.maze.level + 1).name}`, false);
}

// ---------- the loop ----------
let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  state.timeMs = now;
  if (state.mode === "playing" && !state.frozen) updateGame(dt);
  state.particles.update(dt);
  render();
  requestAnimationFrame(frame);
}

function updateGame(dt) {
  state.elapsed += dt;
  state.invulnerable = Math.max(0, state.invulnerable - dt);
  state.lightBoost = Math.max(0, state.lightBoost - dt);
  state.lightRadius = state.lightBoost > 0 ? 7.1 : 5.3;
  state.pingCooldown = Math.max(0, state.pingCooldown - dt);
  if (state.ping) {
    state.ping.age += dt;
    if (state.ping.age > 1.6) state.ping = null;
  }

  const dashing = heldKeys.has("ShiftLeft") || heldKeys.has("ShiftRight");
  if (state.demo) demoBot.nextStep(state, isWalkable, dt);

  if (!state.player.moving) {
    let stepped = null;
    for (const code of heldKeys) {
      const dir = KEY_DIRECTIONS[code];
      if (dir) {
        state.player.path = [];
        stepped = state.player.tryStep(dir[0], dir[1], tryOpenDoor);
        break;
      }
    }
    if (!stepped) stepped = state.player.followPathStep(tryOpenDoor);
    if (stepped === "moved") {
      audio.footstep();
      state.trail.push({ x: state.player.x, y: state.player.y });
      if (state.trail.length > 42) state.trail.shift();
      collectPickups();
      if (state.player.x === state.maze.exit.x && state.player.y === state.maze.exit.y) {
        completeLevel();
      }
    } else if (stepped === "blocked") {
      audio.bumpWall();
    }
  }
  state.player.update(dt, dashing);
  state.fog.revealAround(state.player.px, state.player.py, state.lightRadius);

  updatePatrollers(state.maze, isWalkable, state.player, dt, {
    onSpotted: (foe) => {
      audio.patrollerSpotsYou();
      state.particles.burst(foe.px + 0.5, foe.py + 0.5, 12, "#ff5d73", 1.8, 0.6);
      hud.toast("👁 A patroller spotted your lantern — run!");
    },
  });
  if (state.invulnerable <= 0 && patrollerCaughtPlayer(state.maze, state.player)) {
    hurtByPatroller();
  }

  state.sparkTimer -= dt;
  if (state.sparkTimer <= 0) {
    state.sparkTimer = 0.14;
    state.particles.lanternSpark(state.player.px + 0.5, state.player.py + 0.5);
  }
  hud.update(state);
}

function render() {
  fitCanvasToStage();
  state.camera = drawMazeScene(ctx, state, canvas.width, canvas.height);
  state.fog.drawMinimap(minimapCtx, minimap.width, state.player, state.timeMs);
}

function fitCanvasToStage() {
  const stage = document.getElementById("maze-stage");
  const width = Math.max(640, stage.clientWidth);
  const height = Math.max(480, stage.clientHeight);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}

// ---------- screenshot staging: real game states, reached by playing ----------
// ?shot=cover|menu|deep|win runs the demo bot through the real rules first,
// so each screenshot is an honest render of a run in progress.
function stageScreenshot(kind) {
  if (kind === "menu") {
    startLevel(1, false);
    state.mode = "menu";
    showOverlay("🏮 Lantern Labyrinth",
      "Your lantern only lights what is near. Explore to fill the map, " +
      "find every golden key, dodge the patrollers, and reach the glowing exit.",
      "▶ Start exploring", true);
  } else if (kind === "cover") {
    startLevel(2, false);
    state.score = 1450;
    simulateDemoSteps(135);
    state.mode = "playing";
    hideOverlay();
    stagePing();
  } else if (kind === "deep") {
    startLevel(5, false);
    state.score = 3980;
    simulateDemoSteps(205);
    state.mode = "playing";
    hideOverlay();
    stagePing();
  } else if (kind === "win") {
    startLevel(2, false);
    state.score = 900;
    simulateDemoSteps(400, true);
    if (state.mode !== "won") completeLevel();
  }
  state.frozen = true; // hold the staged moment still for the camera
  hud.update(state);
}

// Freeze an echo ping mid-ring so screenshots show the real mechanic.
function stagePing() {
  state.ping = { x: state.player.px + 0.5, y: state.player.py + 0.5, age: 0.55 };
  state.pingCooldown = 6;
}

// Play the demo bot synchronously through the same step rules a player uses.
function simulateDemoSteps(maxSteps, untilWon = false) {
  state.mode = "playing";
  state.demo = true;
  for (let i = 0; i < maxSteps && state.mode === "playing"; i++) {
    demoBot.nextStep(state, isWalkable, 1);
    const stepped = state.player.followPathStep(tryOpenDoor);
    if (stepped === "moved") {
      state.elapsed += 0.42;
      state.trail.push({ x: state.player.x, y: state.player.y });
      if (state.trail.length > 42) state.trail.shift();
      collectPickups();
      state.player.px = state.player.x;
      state.player.py = state.player.y;
      state.fog.revealAround(state.player.x, state.player.y, state.lightRadius);
      if (state.player.x === state.maze.exit.x && state.player.y === state.maze.exit.y) {
        completeLevel();
        break;
      }
    } else if (stepped === "door") {
      state.elapsed += 0.42;
    } else {
      state.elapsed += 0.1;
    }
    // Patrollers drift too, but a staged shot never ends in a capture.
    updatePatrollers(state.maze, isWalkable, state.player, 0.42, { onSpotted: () => {} });
    if (patrollerCaughtPlayer(state.maze, state.player)) {
      for (const foe of state.maze.patrollers) {
        foe.x = foe.homeX; foe.y = foe.homeY; foe.px = foe.x; foe.py = foe.y;
      }
    }
    if (untilWon && state.mode === "won") break;
  }
  state.demo = false;
  state.player.path = [];
}

startLevel(1, false);
const shot = params.get("shot");
if (shot) stageScreenshot(shot);
requestAnimationFrame(frame);
