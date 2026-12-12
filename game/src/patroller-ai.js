// Patrollers: they wander their halls until your lantern comes close, then
// hunt you down the corridors. A wrong turn near one costs a heart.
import { findPath, breadthFirstDistances, cellKey } from "./pathfinding.js";

const SIGHT_RANGE = 6; // cells of corridor distance, not straight line

export function updatePatrollers(maze, isWalkable, player, dt, events) {
  for (const foe of maze.patrollers) {
    foe.stepTimer -= dt;
    // Smooth glide toward the cell it occupies.
    const glide = Math.min(1, dt * 5);
    foe.px += (foe.x - foe.px) * glide;
    foe.py += (foe.y - foe.py) * glide;
    if (foe.stepTimer > 0) continue;

    const distances = breadthFirstDistances(maze.width, maze.height, isWalkable, foe.x, foe.y);
    const playerDistance = distances.get(cellKey(player.x, player.y));
    const seesPlayer = playerDistance !== undefined && playerDistance <= SIGHT_RANGE;
    if (seesPlayer && !foe.chasing) events.onSpotted(foe);
    foe.chasing = seesPlayer;

    if (seesPlayer) {
      const path = findPath(maze.width, maze.height, isWalkable, foe.x, foe.y, player.x, player.y);
      if (path && path.length > 1) {
        [foe.x, foe.y] = path[1];
      }
      foe.stepTimer = 0.34; // hunting pace: slower than your dash, faster than a stroll
    } else {
      wanderOneStep(maze, isWalkable, foe);
      foe.stepTimer = 0.55;
    }
  }
}

function wanderOneStep(maze, isWalkable, foe) {
  const options = [
    [foe.x + 1, foe.y], [foe.x - 1, foe.y], [foe.x, foe.y + 1], [foe.x, foe.y - 1],
  ].filter(([x, y]) => isWalkable(x, y));
  if (!options.length) return;
  // Prefer drifting back toward home so patrols stay spread over the maze.
  options.sort((a, b) =>
    (Math.abs(a[0] - foe.homeX) + Math.abs(a[1] - foe.homeY)) -
    (Math.abs(b[0] - foe.homeX) + Math.abs(b[1] - foe.homeY)));
  const choice = Math.random() < 0.65 ? options[0] : options[Math.floor(Math.random() * options.length)];
  [foe.x, foe.y] = choice;
}

export function patrollerCaughtPlayer(maze, player) {
  return maze.patrollers.some(
    (foe) => Math.hypot(foe.px - player.px, foe.py - player.py) < 0.55);
}
