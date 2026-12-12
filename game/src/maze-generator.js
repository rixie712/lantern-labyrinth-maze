// Procedural maze generation: a recursive-backtracker labyrinth with a few
// loops braided in, then keys, locked doors, gems, oil and patrollers placed
// by walking distance so every level is solvable and worth exploring.
import { makeRng, shuffleInPlace, pickRandom } from "./rng.js";
import { breadthFirstDistances, farthestCell, cellKey, DIRECTIONS } from "./pathfinding.js";

export const CELL = { WALL: 0, FLOOR: 1, DOOR: 2 };

export function generateMaze(level, seed) {
  const rng = makeRng(seed * 7919 + level * 104729);
  const cols = Math.min(11 + level * 2, 27); // rooms across (odd grid below)
  const rows = Math.min(8 + level * 2, 21);
  const width = cols * 2 + 1;
  const height = rows * 2 + 1;
  const grid = carveLabyrinth(rng, width, height);
  braidLoops(rng, grid, width, height, level);

  const start = { x: 1, y: 1 };
  const isFloor = (x, y) => grid[y][x] === CELL.FLOOR;
  const fromStart = breadthFirstDistances(width, height, isFloor, start.x, start.y);
  const exitSpot = farthestCell(fromStart);
  const exit = { x: exitSpot.x, y: exitSpot.y };

  const doors = placeLockedDoors(rng, grid, width, height, start, exit, level);
  const keys = placeKeys(rng, grid, width, height, start, exit, doors);
  const gems = scatterPickups(rng, grid, width, height, fromStart, 6 + level, [start, exit, ...keys]);
  const oils = scatterPickups(rng, grid, width, height, fromStart, 2, [start, exit, ...keys, ...gems]);
  const patrollers = placePatrollers(rng, grid, width, height, fromStart, level, start);

  return {
    level, seed, width, height, grid, start, exit, doors, keys, gems, oils,
    patrollers, solutionLength: exitSpot.distance,
  };
}

// Classic recursive backtracker over the room lattice.
function carveLabyrinth(rng, width, height) {
  const grid = Array.from({ length: height }, () => new Array(width).fill(CELL.WALL));
  const stack = [[1, 1]];
  grid[1][1] = CELL.FLOOR;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const neighbours = [];
    for (const dir of DIRECTIONS) {
      const nx = x + dir.dx * 2;
      const ny = y + dir.dy * 2;
      if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && grid[ny][nx] === CELL.WALL) {
        neighbours.push([nx, ny, dir]);
      }
    }
    if (!neighbours.length) {
      stack.pop();
      continue;
    }
    const [nx, ny, dir] = pickRandom(rng, neighbours);
    grid[y + dir.dy][x + dir.dx] = CELL.FLOOR;
    grid[ny][nx] = CELL.FLOOR;
    stack.push([nx, ny]);
  }
  return grid;
}

// Knock a few extra walls down so the maze has loops: a wrong turn can be
// escaped, and patrollers can be dodged around a block.
function braidLoops(rng, grid, width, height, level) {
  const wanted = 4 + level * 2;
  let opened = 0;
  for (let tries = 0; tries < 400 && opened < wanted; tries++) {
    const x = 1 + Math.floor(rng() * (width - 2));
    const y = 1 + Math.floor(rng() * (height - 2));
    if (grid[y][x] !== CELL.WALL) continue;
    const horizontal = grid[y][x - 1] === CELL.FLOOR && grid[y][x + 1] === CELL.FLOOR;
    const vertical = grid[y - 1][x] === CELL.FLOOR && grid[y + 1][x] === CELL.FLOOR;
    if (horizontal !== vertical) {
      grid[y][x] = CELL.FLOOR;
      opened++;
    }
  }
}

// Locked doors sit on the true route to the exit, so keys are never optional.
function placeLockedDoors(rng, grid, width, height, start, exit, level) {
  const wanted = Math.min(1 + Math.floor(level / 2), 3);
  // Doors already placed count as passable while planning the next one.
  const isFloor = (x, y) => grid[y][x] === CELL.FLOOR || grid[y][x] === CELL.DOOR;
  const doors = [];
  for (let i = 0; i < wanted; i++) {
    const distances = breadthFirstDistances(width, height, isFloor, start.x, start.y);
    const route = routeFromDistances(distances, exit);
    if (!route || route.length < 12) break;
    const at = Math.floor(route.length * (0.45 + 0.18 * i));
    const [x, y] = route[Math.min(at, route.length - 3)];
    if (grid[y][x] !== CELL.FLOOR) continue;
    grid[y][x] = CELL.DOOR;
    doors.push({ x, y, open: false });
  }
  return doors;
}

function routeFromDistances(distances, goal) {
  if (!distances.has(cellKey(goal.x, goal.y))) return null;
  const route = [[goal.x, goal.y]];
  let [x, y] = [goal.x, goal.y];
  while (distances.get(cellKey(x, y)) > 0) {
    const d = distances.get(cellKey(x, y));
    const step = DIRECTIONS
      .map((dir) => [x + dir.dx, y + dir.dy])
      .find(([nx, ny]) => distances.get(cellKey(nx, ny)) === d - 1);
    if (!step) return null;
    [x, y] = step;
    route.push([x, y]);
  }
  return route.reverse();
}

// Each key hides in a dead end on the start side of its door: reachable
// without the key, but off the obvious route.
function placeKeys(rng, grid, width, height, start, exit, doors) {
  const keys = [];
  for (const door of doors) {
    const reachable = breadthFirstDistances(
      width, height, (x, y) => grid[y][x] === CELL.FLOOR, start.x, start.y);
    const deadEnds = [];
    for (const [key, d] of reachable) {
      const [x, y] = key.split(",").map(Number);
      if (d < 6 || keys.some((k) => k.x === x && k.y === y)) continue;
      if ((x === exit.x && y === exit.y) || (x === start.x && y === start.y)) continue;
      const exits = DIRECTIONS.filter((dir) => grid[y + dir.dy][x + dir.dx] !== CELL.WALL).length;
      if (exits === 1) deadEnds.push({ x, y, d });
    }
    shuffleInPlace(rng, deadEnds);
    deadEnds.sort((a, b) => b.d - a.d);
    // Fallback: the farthest cell actually reachable right now, never a
    // guessed cell that might sit in a sealed pocket.
    let spot = deadEnds[0];
    if (!spot) {
      let bestDistance = -1;
      for (const [key, d] of reachable) {
        const [x, y] = key.split(",").map(Number);
        if ((x === exit.x && y === exit.y) || keys.some((k) => k.x === x && k.y === y)) continue;
        if (d > bestDistance) { bestDistance = d; spot = { x, y }; }
      }
    }
    keys.push({ x: spot.x, y: spot.y, taken: false, doorX: door.x, doorY: door.y });
    // The next key may live beyond this door once it is opened.
    grid[door.y][door.x] = CELL.FLOOR;
    door.placedKey = true;
  }
  for (const door of doors) grid[door.y][door.x] = CELL.DOOR;
  return keys;
}

function scatterPickups(rng, grid, width, height, distances, count, avoid) {
  const spots = [];
  for (const [key, d] of distances) {
    const [x, y] = key.split(",").map(Number);
    if (d < 5 || grid[y][x] !== CELL.FLOOR) continue;
    if (avoid.some((a) => a.x === x && a.y === y)) continue;
    spots.push({ x, y });
  }
  shuffleInPlace(rng, spots);
  return spots.slice(0, count).map((s) => ({ ...s, taken: false }));
}

function placePatrollers(rng, grid, width, height, distances, level, start) {
  const count = Math.min(level, 5);
  const spots = [];
  for (const [key, d] of distances) {
    const [x, y] = key.split(",").map(Number);
    if (d > 14 && grid[y][x] === CELL.FLOOR) spots.push({ x, y });
  }
  shuffleInPlace(rng, spots);
  return spots.slice(0, count).map((s) => ({
    x: s.x, y: s.y, homeX: s.x, homeY: s.y,
    px: s.x, py: s.y, path: [], stepTimer: rng() * 0.4, chasing: false,
  }));
}
