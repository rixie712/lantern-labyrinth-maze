// Player movement: smooth gliding between cells, keyboard and click-to-move,
// a stamina dash, and a bump you can feel when a wall says no.
import { findPath } from "./pathfinding.js";

export class PlayerController {
  constructor(maze, isWalkable) {
    this.maze = maze;
    this.isWalkable = isWalkable;
    this.x = maze.start.x;
    this.y = maze.start.y;
    this.px = this.x;
    this.py = this.y;
    this.facing = { dx: 1, dy: 0 };
    this.path = [];
    this.moves = 0;
    this.stamina = 1;
    this.bumpShake = 0;
    this.stepPhase = 0;
  }

  get moving() {
    return Math.abs(this.px - this.x) > 0.01 || Math.abs(this.py - this.y) > 0.01;
  }

  // Try to step one cell. Returns "moved", "blocked" or "door".
  tryStep(dx, dy, onDoor) {
    this.facing = { dx, dy };
    const nx = this.x + dx;
    const ny = this.y + dy;
    if (this.isWalkable(nx, ny)) {
      this.x = nx;
      this.y = ny;
      this.moves++;
      return "moved";
    }
    if (onDoor && onDoor(nx, ny)) return "door";
    this.bumpShake = 1;
    return "blocked";
  }

  // Mouse: click a corridor and the lantern-bearer walks the honest route.
  walkTo(goalX, goalY) {
    const path = findPath(
      this.maze.width, this.maze.height, this.isWalkable, this.x, this.y, goalX, goalY);
    if (path && path.length > 1) {
      this.path = path.slice(1);
      return true;
    }
    return false;
  }

  followPathStep(onDoor) {
    if (!this.path.length || this.moving) return null;
    const [nx, ny] = this.path[0];
    const result = this.tryStep(nx - this.x, ny - this.y, onDoor);
    if (result === "moved") this.path.shift();
    else this.path = [];
    return result;
  }

  update(dt, dashing) {
    const speed = dashing && this.stamina > 0.05 ? 11 : 6.2; // cells per second
    if (dashing && this.moving) this.stamina = Math.max(0, this.stamina - dt * 0.55);
    else this.stamina = Math.min(1, this.stamina + dt * 0.3);
    const dx = this.x - this.px;
    const dy = this.y - this.py;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.001) {
      const step = Math.min(dist, speed * dt);
      this.px += (dx / dist) * step;
      this.py += (dy / dist) * step;
      this.stepPhase += dt * (dashing ? 15 : 10);
    }
    this.bumpShake = Math.max(0, this.bumpShake - dt * 6);
  }
}
