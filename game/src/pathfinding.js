// Breadth-first search over the maze grid: distances, routes, click-to-move
// and the demo bot all share this one honest pathfinder.
export const DIRECTIONS = [
  { dx: 1, dy: 0, name: "right" },
  { dx: -1, dy: 0, name: "left" },
  { dx: 0, dy: 1, name: "down" },
  { dx: 0, dy: -1, name: "up" },
];

export function cellKey(x, y) {
  return x + "," + y;
}

// isOpen(x, y) decides whether a cell can be walked through.
export function breadthFirstDistances(width, height, isOpen, startX, startY) {
  const distances = new Map();
  const queue = [[startX, startY]];
  distances.set(cellKey(startX, startY), 0);
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    const d = distances.get(cellKey(x, y));
    for (const dir of DIRECTIONS) {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (!isOpen(nx, ny) || distances.has(cellKey(nx, ny))) continue;
      distances.set(cellKey(nx, ny), d + 1);
      queue.push([nx, ny]);
    }
  }
  return distances;
}

export function findPath(width, height, isOpen, startX, startY, goalX, goalY) {
  const cameFrom = new Map();
  const queue = [[startX, startY]];
  cameFrom.set(cellKey(startX, startY), null);
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === goalX && y === goalY) break;
    for (const dir of DIRECTIONS) {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (!isOpen(nx, ny) || cameFrom.has(cellKey(nx, ny))) continue;
      cameFrom.set(cellKey(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  if (!cameFrom.has(cellKey(goalX, goalY))) return null;
  const path = [];
  let cursor = [goalX, goalY];
  while (cursor) {
    path.push(cursor);
    cursor = cameFrom.get(cellKey(cursor[0], cursor[1]));
  }
  return path.reverse();
}

// The farthest reachable cell from a start: where the exit likes to hide.
export function farthestCell(distances) {
  let best = null;
  let bestDistance = -1;
  for (const [key, d] of distances) {
    if (d > bestDistance) {
      bestDistance = d;
      const [x, y] = key.split(",").map(Number);
      best = { x, y, distance: d };
    }
  }
  return best;
}
