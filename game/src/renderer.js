// Canvas renderer: deterministic brickwork walls with torch sconces, crystal
// clusters and hanging banners, carpet-runner stone floors, a warm lantern
// glow that follows you, and unexplored halls kept as a readable dim
// silhouette of the same maze instead of a flat navy void.
import { CELL } from "./maze-generator.js";

export const CELL_PIXELS = 44;

export function cameraFor(player, maze, viewWidth, viewHeight) {
  const viewCellsX = viewWidth / CELL_PIXELS;
  const viewCellsY = viewHeight / CELL_PIXELS;
  const clamp = (v, max) => Math.max(0, Math.min(Math.max(0, max), v));
  return {
    x: clamp(player.px + 0.5 - viewCellsX / 2, maze.width - viewCellsX),
    y: clamp(player.py + 0.5 - viewCellsY / 2, maze.height - viewCellsY),
  };
}

export function drawMazeScene(ctx, state, viewWidth, viewHeight) {
  const { maze, fog, player, theme, particles, trail, timeMs } = state;
  const camera = cameraFor(player, maze, viewWidth, viewHeight);
  const backdrop = ctx.createLinearGradient(0, 0, 0, viewHeight);
  backdrop.addColorStop(0, "#0d1338");
  backdrop.addColorStop(1, "#05081a");
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, viewWidth, viewHeight);

  const x0 = Math.max(0, Math.floor(camera.x));
  const y0 = Math.max(0, Math.floor(camera.y));
  const x1 = Math.min(maze.width - 1, Math.ceil(camera.x + viewWidth / CELL_PIXELS));
  const y1 = Math.min(maze.height - 1, Math.ceil(camera.y + viewHeight / CELL_PIXELS));

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      drawCell(ctx, state, x, y, camera);
    }
  }
  drawWallDecor(ctx, state, x0, y0, x1, y1, camera);
  drawFootprintTrail(ctx, trail, camera);
  const revealed = (x, y) => pingReveals(state, x, y);
  for (const gem of maze.gems) if (!gem.taken) drawGem(ctx, gem, camera, timeMs, fog, revealed(gem.x, gem.y));
  for (const oil of maze.oils) if (!oil.taken) drawLanternOil(ctx, oil, camera, fog, revealed(oil.x, oil.y));
  for (const key of maze.keys) if (!key.taken) drawGoldenKey(ctx, key, camera, timeMs, fog, revealed(key.x, key.y));
  drawExitPortal(ctx, maze.exit, camera, timeMs);
  for (const foe of maze.patrollers) drawPatroller(ctx, foe, camera, timeMs, fog, revealed(foe.px, foe.py));
  drawEchoPing(ctx, state, camera);
  drawLanternBearer(ctx, player, camera, timeMs);
  particles.draw(ctx, CELL_PIXELS, camera.x, camera.y);
  drawDustMotes(ctx, viewWidth, viewHeight, timeMs);
  drawLanternGlow(ctx, player, camera, viewWidth, viewHeight, state.lightRadius);
  return camera;
}

// Echo ping reveals entities within 7 cells while its ring is alive.
function pingReveals(state, x, y) {
  if (!state.ping) return false;
  return Math.hypot(x + 0.5 - state.ping.x, y + 0.5 - state.ping.y) <= 7;
}

function drawEchoPing(ctx, state, camera) {
  if (!state.ping) return;
  const cx = (state.ping.x - camera.x) * CELL_PIXELS;
  const cy = (state.ping.y - camera.y) * CELL_PIXELS;
  for (let i = 0; i < 3; i++) {
    const t = state.ping.age / 1.6 - i * 0.16;
    if (t <= 0 || t >= 1) continue;
    ctx.strokeStyle = `rgba(125,240,255,${0.75 * (1 - t)})`;
    ctx.lineWidth = 3.5 - i;
    ctx.beginPath();
    ctx.arc(cx, cy, t * 7 * CELL_PIXELS, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function cellRect(x, y, camera) {
  return [(x - camera.x) * CELL_PIXELS, (y - camera.y) * CELL_PIXELS];
}

// Deterministic 0..1 hash per cell, so brick tints, cracks, pebbles and
// decor placement are stable frame to frame (no flickering textures).
function hash2(x, y, salt = 0) {
  let n = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  n = Math.imul(n ^ (n >> 13), 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function isOpen(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.width && y < maze.height &&
    maze.grid[y][x] !== CELL.WALL;
}

function drawCell(ctx, state, x, y, camera) {
  const { maze, fog, theme } = state;
  const [px, py] = cellRect(x, y, camera);
  const kind = maze.grid[y][x];
  const explored = fog.isExplored(x, y);
  if (kind === CELL.WALL) drawWallCell(ctx, state, x, y, px, py, explored);
  else drawFloorCell(ctx, state, x, y, px, py, explored);
  if (kind === CELL.DOOR) drawLockedDoor(ctx, px, py, maze.doors.find((d) => d.x === x && d.y === y));
}

// Brick courses with per-brick tint variation, mortar joints, cracks and
// speckles. Unexplored walls keep the same brickwork in a dimmer shade of
// the theme colour, so the whole labyrinth silhouette stays readable.
function drawWallCell(ctx, state, x, y, px, py, explored) {
  const { maze, theme } = state;
  const S = CELL_PIXELS;
  ctx.fillStyle = explored ? theme.wall : shade(theme.wall, -16);
  ctx.fillRect(px, py, S, S);

  const rows = 3;
  const rowH = S / rows;
  for (let row = 0; row < rows; row++) {
    // Two bricks per row, joints offset on alternate courses and rows.
    const offset = ((y + row) % 2) * (S / 4);
    for (let col = -1; col < 3; col++) {
      const bx = px + col * (S / 2) + offset;
      const tint = hash2(x * 2 + col, y * 3 + row, 7);
      ctx.fillStyle = tint > 0.5
        ? `rgba(255,255,255,${(explored ? 0.05 : 0.03) + tint * 0.05})`
        : `rgba(0,0,10,${(explored ? 0.08 : 0.05) + tint * 0.08})`;
      ctx.fillRect(Math.max(px, bx), py + row * rowH,
        Math.min(px + S, bx + S / 2) - Math.max(px, bx), rowH);
    }
    // Mortar: horizontal course line plus the staggered vertical joints.
    ctx.fillStyle = explored ? "rgba(0,0,12,0.4)" : "rgba(0,0,12,0.3)";
    if (row > 0) ctx.fillRect(px, py + row * rowH - 1, S, 2);
    for (let col = 0; col < 3; col++) {
      const jx = px + col * (S / 2) + offset;
      if (jx > px + 1 && jx < px + S - 1) ctx.fillRect(jx - 1, py + row * rowH, 2, rowH);
    }
  }

  // Speckles and the occasional crack, placed by hash so they never move.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = `rgba(255,255,255,${explored ? 0.1 : 0.05})`;
    ctx.beginPath();
    ctx.arc(px + 6 + hash2(x, y, 20 + i) * (S - 12),
      py + 6 + hash2(x, y, 30 + i) * (S - 12), 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (hash2(x, y, 41) < 0.16) {
    ctx.strokeStyle = explored ? "rgba(0,0,12,0.45)" : "rgba(0,0,12,0.3)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const cx = px + 10 + hash2(x, y, 42) * 22;
    ctx.moveTo(cx, py + 4);
    ctx.lineTo(cx + 5, py + 16);
    ctx.lineTo(cx - 2, py + 28);
    ctx.lineTo(cx + 4, py + S - 5);
    ctx.stroke();
  }

  const openAbove = isOpen(maze, x, y - 1);
  const openBelow = isOpen(maze, x, y + 1);
  const openLeft = isOpen(maze, x - 1, y);
  const openRight = isOpen(maze, x + 1, y);
  if (!openAbove && !openBelow && !openLeft && !openRight) {
    // Solid rock far from any corridor sits a shade darker.
    ctx.fillStyle = "rgba(2,4,20,0.22)";
    ctx.fillRect(px, py, S, S);
  }
  if (openAbove) {
    // Lit top cap where the wall meets a corridor above it.
    ctx.fillStyle = explored ? theme.wallTop : shade(theme.wallTop, -52);
    ctx.fillRect(px, py, S, 7);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(px, py, S, 2);
  }
  if (openBelow) {
    // Front face: warm rim light along the foot of the wall.
    ctx.fillStyle = "rgba(0,0,10,0.35)";
    ctx.fillRect(px, py + S - 6, S, 6);
    ctx.fillStyle = explored ? "rgba(255,201,77,0.4)" : "rgba(255,201,77,0.16)";
    ctx.fillRect(px, py + S - 2, S, 2);
  }
  if (openLeft) { ctx.fillStyle = "rgba(255,255,255,0.1)"; ctx.fillRect(px, py, 3, S); }
  if (openRight) { ctx.fillStyle = "rgba(0,0,10,0.3)"; ctx.fillRect(px + S - 3, py, 3, S); }
}

// Warm stone tiles with a carpet runner that joins up along the corridor,
// wall shadows for depth, and pebble speckles. Unexplored floors are the
// same pattern dimmed, so corridors read even before you reach them.
function drawFloorCell(ctx, state, x, y, px, py, explored) {
  const { maze, theme } = state;
  const S = CELL_PIXELS;
  const checker = (x + y) % 2 === 0;
  const base = checker ? theme.floor : (theme.floorAlt || shade(theme.floor, -16));
  ctx.fillStyle = explored ? base : shade(base, -66);
  ctx.fillRect(px, py, S, S);

  // Stone tile seams and pebbles.
  ctx.fillStyle = explored ? "rgba(58,34,8,0.3)" : "rgba(20,12,4,0.35)";
  ctx.fillRect(px + S / 2 - 1, py, 2, S);
  ctx.fillRect(px, py + S / 2 - 1, S, 2);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? "rgba(255,240,210,0.16)" : "rgba(58,34,8,0.22)";
    if (!explored) ctx.fillStyle = "rgba(255,240,210,0.06)";
    ctx.beginPath();
    ctx.arc(px + 5 + hash2(x, y, 50 + i) * (S - 10),
      py + 5 + hash2(x, y, 60 + i) * (S - 10), 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Carpet runner: extends to each open neighbour so paths look woven
  // together, with an accent diamond motif in the middle of every tile.
  const inset = 9;
  const cx0 = isOpen(maze, x - 1, y) ? px : px + inset;
  const cx1 = isOpen(maze, x + 1, y) ? px + S : px + S - inset;
  const cy0 = isOpen(maze, x, y - 1) ? py : py + inset;
  const cy1 = isOpen(maze, x, y + 1) ? py + S : py + S - inset;
  ctx.globalAlpha = explored ? 0.88 : 0.4;
  ctx.fillStyle = theme.carpet || "#7a2e4d";
  ctx.fillRect(cx0, cy0, cx1 - cx0, cy1 - cy0);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = explored ? "rgba(255,217,122,0.65)" : "rgba(255,217,122,0.22)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (!isOpen(maze, x - 1, y)) { ctx.moveTo(cx0 + 1, cy0); ctx.lineTo(cx0 + 1, cy1); }
  if (!isOpen(maze, x + 1, y)) { ctx.moveTo(cx1 - 1, cy0); ctx.lineTo(cx1 - 1, cy1); }
  if (!isOpen(maze, x, y - 1)) { ctx.moveTo(cx0, cy0 + 1); ctx.lineTo(cx1, cy0 + 1); }
  if (!isOpen(maze, x, y + 1)) { ctx.moveTo(cx0, cy1 - 1); ctx.lineTo(cx1, cy1 - 1); }
  ctx.stroke();
  const mx = px + S / 2;
  const my = py + S / 2;
  ctx.fillStyle = explored ? "rgba(255,217,122,0.55)" : "rgba(255,217,122,0.16)";
  ctx.beginPath();
  ctx.moveTo(mx, my - 7);
  ctx.lineTo(mx + 7, my);
  ctx.lineTo(mx, my + 7);
  ctx.lineTo(mx - 7, my);
  ctx.closePath();
  ctx.fill();

  // Soft shadow cast by neighbouring walls gives the corridor depth.
  if (!isOpen(maze, x, y - 1)) {
    ctx.fillStyle = "rgba(10,6,24,0.32)"; ctx.fillRect(px, py, S, 5);
    ctx.fillStyle = "rgba(10,6,24,0.16)"; ctx.fillRect(px, py + 5, S, 5);
  }
  if (!isOpen(maze, x - 1, y)) {
    ctx.fillStyle = "rgba(10,6,24,0.22)"; ctx.fillRect(px, py, 5, S);
  }
}

// Wall dressing on explored front faces: flickering torch sconces, crystal
// clusters in the theme accent, and hanging banners. Placement is hashed
// per cell, so the same wall always wears the same decoration.
function drawWallDecor(ctx, state, x0, y0, x1, y1, camera) {
  const { maze, fog, theme, timeMs } = state;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (maze.grid[y][x] !== CELL.WALL || !fog.isExplored(x, y)) continue;
      const frontFace = isOpen(maze, x, y + 1);
      const nearCorridor = frontFace || isOpen(maze, x, y - 1) ||
        isOpen(maze, x - 1, y) || isOpen(maze, x + 1, y);
      if (!nearCorridor) continue;
      const [px, py] = cellRect(x, y, camera);
      const roll = hash2(x, y, 99);
      if (frontFace && roll < 0.15) drawTorchSconce(ctx, px, py, x, timeMs);
      else if (roll > 0.9) drawCrystalCluster(ctx, px, py, theme, timeMs, x + y);
      else if (frontFace && roll > 0.46 && roll < 0.56) drawBanner(ctx, px, py, theme);
    }
  }
}

function drawTorchSconce(ctx, px, py, seed, timeMs) {
  const cx = px + CELL_PIXELS / 2;
  const cy = py + CELL_PIXELS / 2;
  const flicker = 1 + Math.sin(timeMs / 120 + seed * 1.7) * 0.14;
  const halo = ctx.createRadialGradient(cx, cy - 4, 2, cx, cy - 4, 38 * flicker);
  halo.addColorStop(0, "rgba(255,180,70,0.4)");
  halo.addColorStop(1, "rgba(255,140,40,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(cx - 40, cy - 44, 80, 80);
  ctx.strokeStyle = "#4a2c08";
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 14);
  ctx.lineTo(cx, cy + 2);
  ctx.stroke();
  ctx.fillStyle = "#6b4210";
  ctx.fillRect(cx - 5, cy - 1, 10, 5);
  ctx.fillStyle = "#ff9d2e";
  ctx.beginPath();
  ctx.moveTo(cx, cy - 17 * flicker);
  ctx.quadraticCurveTo(cx + 7, cy - 6, cx, cy - 1);
  ctx.quadraticCurveTo(cx - 7, cy - 6, cx, cy - 17 * flicker);
  ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath();
  ctx.moveTo(cx, cy - 11 * flicker);
  ctx.quadraticCurveTo(cx + 4, cy - 5, cx, cy - 2);
  ctx.quadraticCurveTo(cx - 4, cy - 5, cx, cy - 11 * flicker);
  ctx.fill();
}

function drawCrystalCluster(ctx, px, py, theme, timeMs, seed) {
  const cx = px + CELL_PIXELS / 2;
  const cy = py + CELL_PIXELS - 8;
  const pulse = 0.75 + Math.sin(timeMs / 420 + seed) * 0.25;
  ctx.fillStyle = theme.accent;
  ctx.globalAlpha = 0.22 * pulse;
  ctx.beginPath();
  ctx.arc(cx, cy - 10, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  const shards = [[-9, 13, -4], [0, 21, 0], [9, 15, 4]];
  for (const [dx, h, lean] of shards) {
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.moveTo(cx + dx - 5, cy);
    ctx.lineTo(cx + dx + lean, cy - h);
    ctx.lineTo(cx + dx + 5, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.beginPath();
    ctx.moveTo(cx + dx + lean, cy - h);
    ctx.lineTo(cx + dx + 5, cy);
    ctx.lineTo(cx + dx + lean, cy);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBanner(ctx, px, py, theme) {
  const cx = px + CELL_PIXELS / 2;
  ctx.fillStyle = "#3a2400";
  ctx.fillRect(cx - 13, py + 3, 26, 3);
  ctx.fillStyle = theme.carpet || "#7a2e4d";
  ctx.beginPath();
  ctx.moveTo(cx - 11, py + 6);
  ctx.lineTo(cx + 11, py + 6);
  ctx.lineTo(cx + 11, py + 30);
  ctx.lineTo(cx, py + 23);
  ctx.lineTo(cx - 11, py + 30);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,217,122,0.8)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = "#ffd97a";
  ctx.beginPath();
  ctx.moveTo(cx, py + 11);
  ctx.lineTo(cx + 5, py + 17);
  ctx.lineTo(cx, py + 23);
  ctx.lineTo(cx - 5, py + 17);
  ctx.closePath();
  ctx.fill();
}

// Warm dust drifting in the lantern light, so still frames feel alive.
function drawDustMotes(ctx, viewWidth, viewHeight, timeMs) {
  for (let i = 0; i < 70; i++) {
    const baseX = hash2(i, 3, 71) * viewWidth;
    const baseY = hash2(i, 9, 72) * viewHeight;
    const drift = Math.sin(timeMs / 1600 + i * 1.3) * 14;
    const rise = ((timeMs / 90 + i * 37) % 60) - 30;
    ctx.fillStyle = `rgba(255,233,168,${0.1 + hash2(i, 5, 73) * 0.16})`;
    ctx.beginPath();
    ctx.arc(baseX + drift, baseY + rise * 0.4, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLockedDoor(ctx, px, py, door) {
  const open = door && door.open;
  ctx.fillStyle = open ? "rgba(181,127,30,0.25)" : "#8a5a14";
  ctx.fillRect(px + 5, py + 2, CELL_PIXELS - 10, CELL_PIXELS - 4);
  ctx.fillStyle = open ? "rgba(255,201,77,0.3)" : "#ffc94d";
  for (let i = 0; i < 3; i++) ctx.fillRect(px + 11 + i * 10, py + 4, 4, CELL_PIXELS - 8);
  if (!open) {
    ctx.fillStyle = "#3a2400";
    ctx.beginPath();
    ctx.arc(px + CELL_PIXELS / 2, py + CELL_PIXELS / 2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffc94d";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🔒", px + CELL_PIXELS / 2, py + CELL_PIXELS / 2 + 1);
  }
}

function drawFootprintTrail(ctx, trail, camera) {
  ctx.fillStyle = "rgba(255,233,168,0.5)";
  trail.forEach((step, i) => {
    const fade = (i + 1) / trail.length;
    ctx.globalAlpha = fade * 0.55;
    const [px, py] = cellRect(step.x, step.y, camera);
    ctx.beginPath();
    ctx.arc(px + CELL_PIXELS / 2 + (i % 2 ? 5 : -5), py + CELL_PIXELS / 2, 3.4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function drawGem(ctx, gem, camera, timeMs, fog, revealed = false) {
  if (!fog.isExplored(gem.x, gem.y) && !revealed) return;
  const [px, py] = cellRect(gem.x, gem.y, camera);
  const bob = Math.sin(timeMs / 320 + gem.x) * 3;
  const cx = px + CELL_PIXELS / 2;
  const cy = py + CELL_PIXELS / 2 + bob;
  ctx.fillStyle = "rgba(93,242,214,0.28)";
  ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#5df2d6";
  ctx.beginPath();
  ctx.moveTo(cx, cy - 11);
  ctx.lineTo(cx + 8, cy);
  ctx.lineTo(cx, cy + 11);
  ctx.lineTo(cx - 8, cy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath();
  ctx.moveTo(cx, cy - 11);
  ctx.lineTo(cx + 8, cy);
  ctx.lineTo(cx - 8, cy);
  ctx.closePath();
  ctx.fill();
}

function drawLanternOil(ctx, oil, camera, fog, revealed = false) {
  if (!fog.isExplored(oil.x, oil.y) && !revealed) return;
  const [px, py] = cellRect(oil.x, oil.y, camera);
  const cx = px + CELL_PIXELS / 2;
  const cy = py + CELL_PIXELS / 2;
  ctx.fillStyle = "#ff9d2e";
  ctx.beginPath();
  ctx.arc(cx, cy + 3, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath();
  ctx.moveTo(cx, cy - 14);
  ctx.quadraticCurveTo(cx + 6, cy - 4, cx, cy - 1);
  ctx.quadraticCurveTo(cx - 6, cy - 4, cx, cy - 14);
  ctx.fill();
}

function drawGoldenKey(ctx, key, camera, timeMs, fog, revealed = false) {
  if (!fog.isExplored(key.x, key.y) && !revealed) return;
  const [px, py] = cellRect(key.x, key.y, camera);
  const bob = Math.sin(timeMs / 260) * 3;
  const cx = px + CELL_PIXELS / 2;
  const cy = py + CELL_PIXELS / 2 + bob;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.6);
  ctx.strokeStyle = "#ffc94d";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(-8, 0, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.lineTo(15, 0);
  ctx.moveTo(10, 0);
  ctx.lineTo(10, 7);
  ctx.moveTo(15, 0);
  ctx.lineTo(15, 8);
  ctx.stroke();
  ctx.restore();
  ctx.font = "bold 15px sans-serif";
  ctx.fillStyle = "#ffe9a8";
  ctx.textAlign = "center";
  ctx.fillText("KEY", cx, py + 13);
}

export function drawExitPortal(ctx, exit, camera, timeMs) {
  const [px, py] = cellRect(exit.x, exit.y, camera);
  const cx = px + CELL_PIXELS / 2;
  const cy = py + CELL_PIXELS / 2;
  const pulse = 1 + 0.12 * Math.sin(timeMs / 240);
  // A beam of light so the way out is worth finding from far away.
  const beam = ctx.createLinearGradient(cx, py - 90, cx, py + CELL_PIXELS);
  beam.addColorStop(0, "rgba(46,230,168,0)");
  beam.addColorStop(1, "rgba(46,230,168,0.4)");
  ctx.fillStyle = beam;
  ctx.fillRect(cx - 13, py - 90, 26, 90 + CELL_PIXELS);
  ctx.strokeStyle = "#2ee6a8";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 15 * pulse, 19 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(46,230,168,0.35)";
  ctx.beginPath();
  ctx.ellipse(cx, cy, 12 * pulse, 16 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d8ffe9";
  ctx.font = "bold 17px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("EXIT ★", cx, py - 6);
}

function drawPatroller(ctx, foe, camera, timeMs, fog, revealed = false) {
  const explored = fog.isExplored(Math.round(foe.px), Math.round(foe.py));
  if (!explored && !revealed) return;
  const cx = (foe.px - camera.x + 0.5) * CELL_PIXELS;
  const cy = (foe.py - camera.y + 0.5) * CELL_PIXELS + Math.sin(timeMs / 180 + foe.homeX) * 2;
  if (revealed && !explored) {
    // Ping-only sighting: a pulsing red warning ring through the fog.
    ctx.strokeStyle = "rgba(255,51,85,0.9)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 21 + Math.sin(timeMs / 160) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + 15, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = foe.chasing ? "#ff3355" : "#c93a52";
  ctx.beginPath();
  ctx.arc(cx, cy, 16, Math.PI, 0);
  ctx.lineTo(cx + 16, cy + 14);
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(cx + 12 - i * 8, cy + 8);
    ctx.lineTo(cx + 8 - i * 8, cy + 14);
  }
  ctx.closePath();
  ctx.fill();
  // Eyes that track the hunt.
  for (const side of [-6, 6]) {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(cx + side, cy - 3, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a0a12";
    ctx.beginPath();
    ctx.arc(cx + side, cy - 2, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (foe.chasing) {
    ctx.fillStyle = "#ffe9a8";
    ctx.font = "bold 22px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("!", cx, cy - 24);
  }
}

function drawLanternBearer(ctx, player, camera, timeMs) {
  const shake = player.bumpShake ? Math.sin(timeMs / 18) * 2.4 * player.bumpShake : 0;
  const cx = (player.px - camera.x + 0.5) * CELL_PIXELS + shake;
  const bob = player.moving ? Math.abs(Math.sin(player.stepPhase)) * 3 : Math.sin(timeMs / 500) * 1.2;
  const cy = (player.py - camera.y + 0.5) * CELL_PIXELS - bob;
  const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 44);
  halo.addColorStop(0, "rgba(255,190,80,0.35)");
  halo.addColorStop(1, "rgba(255,170,60,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(cx - 46, cy - 46, 92, 92);
  // Pulsing gold ring + label so the player is never lost in the maze.
  ctx.strokeStyle = "rgba(255,217,122,0.95)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 15 + bob, 19 + Math.sin(timeMs / 280) * 2, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(13,19,48,0.85)";
  ctx.fillRect(cx - 17, cy - 40, 34, 16);
  ctx.fillStyle = "#ffd97a";
  ctx.fillText("YOU", cx, cy - 28);
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + 17 + bob, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = "#ffb52e";
  ctx.beginPath();
  ctx.moveTo(cx, cy - 15);
  ctx.quadraticCurveTo(cx + 15, cy + 2, cx + 12, cy + 16);
  ctx.lineTo(cx - 12, cy + 16);
  ctx.quadraticCurveTo(cx - 15, cy + 2, cx, cy - 15);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = "#e08a00";
  ctx.beginPath();
  ctx.arc(cx, cy - 9, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe3b3";
  ctx.beginPath();
  ctx.arc(cx + player.facing.dx * 2.5, cy - 8 + player.facing.dy * 1.5, 6.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3a2400";
  for (const side of [-2.6, 2.6]) {
    ctx.beginPath();
    ctx.arc(cx + player.facing.dx * 2.5 + side, cy - 8.5, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
  // The lantern itself, swung toward the facing direction.
  const lx = cx + player.facing.dx * 17 + (player.facing.dy !== 0 ? 12 : 0);
  const ly = cy + 4 + Math.sin(timeMs / 300) * 1.6;
  ctx.strokeStyle = "#7a4d00";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx + player.facing.dx * 8, cy + 2);
  ctx.lineTo(lx, ly - 7);
  ctx.stroke();
  ctx.fillStyle = "#5a3a00";
  ctx.fillRect(lx - 6, ly - 8, 12, 15);
  ctx.fillStyle = "#ffe9a8";
  ctx.fillRect(lx - 4, ly - 5, 8, 9);
  // Dash stamina bar, shown while it refills.
  if (player.stamina < 0.99) {
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(cx - 16, cy + 21, 32, 5);
    ctx.fillStyle = "#7df0ff";
    ctx.fillRect(cx - 15, cy + 22, 30 * player.stamina, 3);
  }
}

function drawLanternGlow(ctx, player, camera, viewWidth, viewHeight, lightRadius) {
  const cx = (player.px - camera.x + 0.5) * CELL_PIXELS;
  const cy = (player.py - camera.y + 0.5) * CELL_PIXELS;
  const radius = lightRadius * CELL_PIXELS;
  const glow = ctx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, radius * 1.55);
  glow.addColorStop(0, "rgba(255,190,80,0.22)");
  glow.addColorStop(0.55, "rgba(255,170,60,0.05)");
  glow.addColorStop(1, "rgba(2,4,16,0.2)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, viewWidth, viewHeight);
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (n & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}
