// Fog of war and the map that fills as you explore: cells the lantern has
// lit stay on the map forever, the rest is darkness until you go there.
import { CELL } from "./maze-generator.js";

export class FogOfWarMap {
  constructor(maze) {
    this.maze = maze;
    this.explored = new Set();
    this.floorTotal = 0;
    for (let y = 0; y < maze.height; y++) {
      for (let x = 0; x < maze.width; x++) {
        if (maze.grid[y][x] !== CELL.WALL) this.floorTotal++;
      }
    }
  }

  // Light every cell within the lantern's radius (walls block the glow).
  revealAround(px, py, radius) {
    const { width, height } = this.maze;
    const cx = Math.round(px);
    const cy = Math.round(py);
    const reach = Math.ceil(radius);
    for (let y = Math.max(0, cy - reach); y <= Math.min(height - 1, cy + reach); y++) {
      for (let x = Math.max(0, cx - reach); x <= Math.min(width - 1, cx + reach); x++) {
        const dx = x - px;
        const dy = y - py;
        if (dx * dx + dy * dy <= radius * radius + 1) this.explored.add(x + "," + y);
      }
    }
  }

  isExplored(x, y) {
    return this.explored.has(x + "," + y);
  }

  exploredPercent() {
    let floors = 0;
    for (const key of this.explored) {
      const [x, y] = key.split(",").map(Number);
      if (this.maze.grid[y][x] !== CELL.WALL) floors++;
    }
    return Math.min(100, Math.round((floors / this.floorTotal) * 100));
  }

  // Draw the whole labyrinth into the side panel: explored corridors lit,
  // unexplored black, exit starred, player a pulsing lantern dot.
  drawMinimap(ctx, size, player, timeMs) {
    const { maze } = this;
    const cell = size / Math.max(maze.width, maze.height);
    const ox = (size - cell * maze.width) / 2;
    const oy = (size - cell * maze.height) / 2;
    ctx.fillStyle = "#05081a";
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < maze.height; y++) {
      for (let x = 0; x < maze.width; x++) {
        if (!this.isExplored(x, y)) continue;
        const kind = maze.grid[y][x];
        ctx.fillStyle = kind === CELL.WALL ? "#2a3568" : kind === CELL.DOOR ? "#b57f1e" : "#7d92e0";
        ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
    for (const key of maze.keys) {
      if (!key.taken && this.isExplored(key.x, key.y)) {
        ctx.fillStyle = "#ffc94d";
        ctx.beginPath();
        ctx.arc(ox + (key.x + 0.5) * cell, oy + (key.y + 0.5) * cell, cell * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The exit is always starred: a way out worth finding.
    const ex = ox + (maze.exit.x + 0.5) * cell;
    const ey = oy + (maze.exit.y + 0.5) * cell;
    const pulse = 1 + 0.25 * Math.sin(timeMs / 220);
    ctx.fillStyle = "#2ee6a8";
    ctx.font = `bold ${Math.max(17, cell * 2.3 * pulse)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("★", ex, ey);
    // Player lantern dot with a soft halo.
    const px = ox + (player.x + 0.5) * cell;
    const py = oy + (player.y + 0.5) * cell;
    const halo = ctx.createRadialGradient(px, py, 0, px, py, cell * 2.4);
    halo.addColorStop(0, "rgba(255,201,77,0.85)");
    halo.addColorStop(1, "rgba(255,201,77,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(px, py, cell * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath();
    ctx.arc(px, py, Math.max(2.6, cell * 0.36), 0, Math.PI * 2);
    ctx.fill();
  }
}
