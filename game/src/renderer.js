// Canvas renderer: bevelled stone walls, a warm lantern glow that follows
// you, explored corridors remembered in dim blue, and a glowing exit portal.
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
  ctx.fillStyle = "#05081a";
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
  drawFootprintTrail(ctx, trail, camera);
  for (const gem of maze.gems) if (!gem.taken) drawGem(ctx, gem, camera, timeMs, fog);
  for (const oil of maze.oils) if (!oil.taken) drawLanternOil(ctx, oil, camera, fog);
  for (const key of maze.keys) if (!key.taken) drawGoldenKey(ctx, key, camera, timeMs, fog);
  drawExitPortal(ctx, maze.exit, camera, timeMs);
  for (const foe of maze.patrollers) drawPatroller(ctx, foe, camera, timeMs, fog);
  drawLanternBearer(ctx, player, camera, timeMs);
  particles.draw(ctx, CELL_PIXELS, camera.x, camera.y);
  drawLanternGlow(ctx, player, camera, viewWidth, viewHeight, state.lightRadius);
  return camera;
}

function cellRect(x, y, camera) {
  return [(x - camera.x) * CELL_PIXELS, (y - camera.y) * CELL_PIXELS];
}

function drawCell(ctx, state, x, y, camera) {
  const { maze, fog, theme } = state;
  const [px, py] = cellRect(x, y, camera);
  const kind = maze.grid[y][x];
  const explored = fog.isExplored(x, y);
  if (kind === CELL.WALL) {
    // Unexplored walls are a faint silhouette; explored stone is bevelled.
    ctx.fillStyle = explored ? theme.wall : "#1a2250";
    ctx.fillRect(px, py, CELL_PIXELS, CELL_PIXELS);
    if (explored) {
      ctx.fillStyle = theme.wallTop;
      ctx.fillRect(px + 3, py + 3, CELL_PIXELS - 6, 9);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(px + 3, py + CELL_PIXELS - 9, CELL_PIXELS - 6, 6);
      ctx.strokeStyle = "rgba(0,0,0,0.45)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 2.5, py + 2.5, CELL_PIXELS - 5, CELL_PIXELS - 5);
    }
    return;
  }
  const checker = (x + y) % 2 === 0;
  ctx.fillStyle = explored ? (checker ? theme.floor : shade(theme.floor, 22)) : "#10173c";
  ctx.fillRect(px, py, CELL_PIXELS, CELL_PIXELS);
  if (explored) {
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.fillRect(px + 2, py + 2, CELL_PIXELS - 4, 3);
  }
  if (kind === CELL.DOOR) drawLockedDoor(ctx, px, py, maze.doors.find((d) => d.x === x && d.y === y));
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

function drawGem(ctx, gem, camera, timeMs, fog) {
  if (!fog.isExplored(gem.x, gem.y)) return;
  const [px, py] = cellRect(gem.x, gem.y, camera);
  const bob = Math.sin(timeMs / 320 + gem.x) * 3;
  const cx = px + CELL_PIXELS / 2;
  const cy = py + CELL_PIXELS / 2 + bob;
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

function drawLanternOil(ctx, oil, camera, fog) {
  if (!fog.isExplored(oil.x, oil.y)) return;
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

function drawGoldenKey(ctx, key, camera, timeMs, fog) {
  if (!fog.isExplored(key.x, key.y)) return;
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

function drawPatroller(ctx, foe, camera, timeMs, fog) {
  if (!fog.isExplored(Math.round(foe.px), Math.round(foe.py))) return;
  const cx = (foe.px - camera.x + 0.5) * CELL_PIXELS;
  const cy = (foe.py - camera.y + 0.5) * CELL_PIXELS + Math.sin(timeMs / 180 + foe.homeX) * 2;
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
  glow.addColorStop(0, "rgba(255,190,80,0.20)");
  glow.addColorStop(0.55, "rgba(255,170,60,0.07)");
  glow.addColorStop(1, "rgba(2,4,16,0.42)");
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
