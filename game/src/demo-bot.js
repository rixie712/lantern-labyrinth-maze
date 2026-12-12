// The demo bot: an attract mode that plays the maze itself — fetching keys,
// unlocking doors and heading for the exit — so anyone can watch a full run.
import { findPath } from "./pathfinding.js";

export class DemoBot {
  constructor() {
    this.target = null;
    this.replanTimer = 0;
  }

  // Decide the next step: nearest untaken key, else its door, else the exit.
  nextStep(state, isWalkable, dt) {
    const { maze, player } = state;
    this.replanTimer -= dt;
    if (player.path.length && this.replanTimer > 0) return;
    this.replanTimer = 0.6;

    const goals = [];
    for (const key of maze.keys) if (!key.taken) goals.push({ x: key.x, y: key.y });
    if (state.keysHeld > 0) {
      for (const door of maze.doors) if (!door.open) goals.push({ x: door.x, y: door.y, door: true });
    }
    goals.push({ x: maze.exit.x, y: maze.exit.y });

    for (const goal of goals) {
      const path = findPath(
        maze.width, maze.height,
        (x, y) => isWalkable(x, y) || (goal.door && x === goal.x && y === goal.y),
        player.x, player.y, goal.x, goal.y);
      if (path && path.length > 1) {
        player.path = path.slice(1);
        this.target = goal;
        return;
      }
    }
  }
}
