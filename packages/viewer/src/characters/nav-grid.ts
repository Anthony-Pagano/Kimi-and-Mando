// Finding Mando's way around the apartment. The floor is cut into small
// squares; a square is blocked if its centre is within his body's radius of
// furniture or a wall. A point counts as free when its square is. A search (A*, "A star") finds the shortest chain of free
// squares, and then the chain is pulled tight into a few straight legs.

import { Box3, type Object3D } from "three";
import { degrees, type FloorPoint, type Visuals } from "../config/visuals";
import type { Apartment } from "../scene/apartment";

export interface NavGrid {
  /** True if he can stand at this point. */
  isFree(point: FloorPoint): boolean;
  /**
   * A walkable route: `from`, the corners to walk via, then `to`. If `from`
   * or `to` is inside furniture (a seat), the first or last leg steps
   * straight out of or into it.
   */
  route(from: FloorPoint, to: FloorPoint): FloorPoint[];
}

/** The eight neighbours of a square: [column step, row step]. */
const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/**
 * The floor each door takes up once it's open (the front door and the
 * fridge's). He keeps off it always, so a door never swings into him and
 * he never walks through an open one.
 */
function openDoors(apartment: Apartment, visuals: Visuals): Box3[] {
  const doors: [door: Object3D, openAngle: number][] = [[apartment.furniture.frontDoor!, visuals.characters.frontDoor.openAngle]];
  for (const { name, pieces } of visuals.apartment.furniture) {
    for (const piece of pieces ?? []) if (piece.on === "hinge") doors.push([apartment.pieces[`${name}.${piece.name}`]!, piece.openAngle ?? 0]);
  }
  return doors.map(([door, openAngle]) => {
    const before = door.rotation.y;
    door.rotation.y = degrees(openAngle);
    door.updateWorldMatrix(true, true);
    const box = new Box3().setFromObject(door);
    door.rotation.y = before;
    door.updateWorldMatrix(true, true);
    return box;
  });
}

export function createNavGrid(apartment: Apartment, visuals: Visuals): NavGrid {
  const { gridCell: cell, bodyRadius, gridMargin, walkThrough, outside } = visuals.characters.walking;
  const rooms = Object.values(visuals.apartment.rooms);
  const minX = Math.min(...rooms.map((room) => room.x[0]), outside[0]) - gridMargin;
  const maxX = Math.max(...rooms.map((room) => room.x[1]), outside[0]) + gridMargin;
  const minZ = Math.min(...rooms.map((room) => room.z[0]), outside[1]) - gridMargin;
  const maxZ = Math.max(...rooms.map((room) => room.z[1]), outside[1]) + gridMargin;
  const columns = Math.ceil((maxX - minX) / cell);
  const rows = Math.ceil((maxZ - minZ) / cell);

  // The floor-plan outline of everything in the way, widened by his body's radius.
  apartment.group.updateMatrixWorld(true);
  const obstacles = [
    ...Object.entries(apartment.furniture)
      .filter(([name]) => !walkThrough.includes(name))
      .map(([, piece]) => piece),
    ...apartment.walls.children.flatMap((wall) => wall.children),
  ].map((object) => new Box3().setFromObject(object));
  obstacles.push(...openDoors(apartment, visuals));
  const blockedAt = (x: number, z: number): boolean =>
    obstacles.some(
      (box) =>
        x > box.min.x - bodyRadius && x < box.max.x + bodyRadius && z > box.min.z - bodyRadius && z < box.max.z + bodyRadius,
    );

  // Mark each square by its centre point.
  const blocked = new Uint8Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      blocked[row * columns + column] = blockedAt(minX + (column + 0.5) * cell, minZ + (row + 0.5) * cell) ? 1 : 0;
    }
  }

  const inside = (column: number, row: number): boolean => column >= 0 && column < columns && row >= 0 && row < rows;
  const freeSquare = (column: number, row: number): boolean => inside(column, row) && blocked[row * columns + column] === 0;
  const squareOf = (point: FloorPoint): [number, number] => [
    Math.floor((point[0] - minX) / cell),
    Math.floor((point[1] - minZ) / cell),
  ];
  const centreOf = (index: number): FloorPoint => [
    minX + ((index % columns) + 0.5) * cell,
    minZ + (Math.floor(index / columns) + 0.5) * cell,
  ];
  const isFree = (point: FloorPoint): boolean => freeSquare(...squareOf(point));

  /**
   * A free square near a point (its own square if free), searching outwards
   * in square rings; within the first ring that has one, the closest by
   * straight-line distance.
   */
  function nearestFree(point: FloorPoint): number {
    const [column, row] = squareOf(point);
    for (let ring = 0; ring < Math.max(columns, rows); ring++) {
      let best = -1;
      let bestDistance = Infinity;
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring || !freeSquare(column + dx, row + dz)) continue;
          const index = (row + dz) * columns + column + dx;
          const [x, z] = centreOf(index);
          const distance = Math.hypot(x - point[0], z - point[1]);
          if (distance < bestDistance) [best, bestDistance] = [index, distance];
        }
      }
      if (best >= 0) return best;
    }
    throw new Error("The walking grid has no free squares.");
  }

  /** A*: the shortest chain of free squares from one square to another, as square numbers. */
  function search(start: number, goal: number): number[] {
    const cost = new Float64Array(columns * rows).fill(Infinity);
    const cameFrom = new Int32Array(columns * rows).fill(-1);
    const [goalX, goalZ] = [goal % columns, Math.floor(goal / columns)];
    // Straight-line distance in squares, allowing diagonals: never more than the real way.
    const estimate = (index: number): number => {
      const dx = Math.abs((index % columns) - goalX);
      const dz = Math.abs(Math.floor(index / columns) - goalZ);
      return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
    };
    const open = new MinHeap();
    cost[start] = 0;
    open.push(start, estimate(start));
    while (open.size > 0) {
      const current = open.pop();
      if (current === goal) break;
      const [column, row] = [current % columns, Math.floor(current / columns)];
      for (const [dx, dz] of NEIGHBOURS) {
        if (!freeSquare(column + dx, row + dz)) continue;
        // No cutting corners: a diagonal step needs both squares beside it free.
        if (dx !== 0 && dz !== 0 && (!freeSquare(column + dx, row) || !freeSquare(column, row + dz))) continue;
        const next = (row + dz) * columns + column + dx;
        const nextCost = cost[current]! + (dx !== 0 && dz !== 0 ? Math.SQRT2 : 1);
        if (nextCost < cost[next]!) {
          cost[next] = nextCost;
          cameFrom[next] = current;
          open.push(next, nextCost + estimate(next));
        }
      }
    }
    if (start !== goal && cameFrom[goal] === -1) return [];
    const chain = [goal];
    while (chain[0] !== start) chain.unshift(cameFrom[chain[0]!]!);
    return chain;
  }

  /**
   * True if the straight line from a to b crosses only free squares. It steps
   * from square to square along the line, so no square it touches is missed.
   */
  function clear(a: FloorPoint, b: FloorPoint): boolean {
    let [column, row] = squareOf(a);
    const [endColumn, endRow] = squareOf(b);
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const stepX = Math.sign(dx);
    const stepZ = Math.sign(dz);
    // How far along the line (0 = a, 1 = b) it crosses into the next column or row, and the gap between crossings.
    let crossX = stepX === 0 ? Infinity : (minX + (column + (stepX > 0 ? 1 : 0)) * cell - a[0]) / dx;
    let crossZ = stepZ === 0 ? Infinity : (minZ + (row + (stepZ > 0 ? 1 : 0)) * cell - a[1]) / dz;
    const gapX = stepX === 0 ? Infinity : cell / Math.abs(dx);
    const gapZ = stepZ === 0 ? Infinity : cell / Math.abs(dz);
    if (!freeSquare(column, row)) return false;
    while (column !== endColumn || row !== endRow) {
      if (crossX > 1 && crossZ > 1) break; // reached b (guards against rounding)
      // So close to a corner that rounding decides which side it passes: count it as through the corner.
      if (Math.abs(crossX - crossZ) < 1e-6) crossZ = crossX;
      if (crossX < crossZ) {
        column += stepX;
        crossX += gapX;
      } else if (crossZ < crossX) {
        row += stepZ;
        crossZ += gapZ;
      } else {
        // Exactly through a corner: the squares on both sides of it count too.
        if (!freeSquare(column + stepX, row) || !freeSquare(column, row + stepZ)) return false;
        column += stepX;
        row += stepZ;
        crossX += gapX;
        crossZ += gapZ;
      }
      if (!freeSquare(column, row)) return false;
    }
    return true;
  }

  function route(from: FloorPoint, to: FloorPoint): FloorPoint[] {
    const start = nearestFree(from);
    const goal = nearestFree(to);
    const chain = search(start, goal);
    // No way through (a config mistake: a spot walled in). Walk straight rather than freeze; tests keep every spot reachable.
    if (chain.length === 0) return [from, to];

    // Pull the chain tight: from each point, jump to the farthest later point in a clear straight line.
    const points: FloorPoint[] = [from, ...chain.map(centreOf), to];
    const tight: FloorPoint[] = [from];
    let i = 0;
    while (i < points.length - 1) {
      let next = i + 1;
      for (let j = points.length - 1; j > i + 1; j--) {
        if (clear(points[i]!, points[j]!)) {
          next = j;
          break;
        }
      }
      tight.push(points[next]!);
      i = next;
    }
    return tight;
  }

  return { isFree, route };
}

/** A queue that always hands back the item with the lowest priority first (for A*). */
class MinHeap {
  private readonly items: number[] = [];
  private readonly priorities: number[] = [];

  get size(): number {
    return this.items.length;
  }

  push(item: number, priority: number): void {
    this.items.push(item);
    this.priorities.push(priority);
    let child = this.items.length - 1;
    while (child > 0) {
      const parent = (child - 1) >> 1;
      if (this.priorities[parent]! <= this.priorities[child]!) break;
      this.swap(parent, child);
      child = parent;
    }
  }

  pop(): number {
    const top = this.items[0]!;
    const lastItem = this.items.pop()!;
    const lastPriority = this.priorities.pop()!;
    if (this.items.length > 0) {
      this.items[0] = lastItem;
      this.priorities[0] = lastPriority;
      let parent = 0;
      for (;;) {
        const left = parent * 2 + 1;
        const right = left + 1;
        let smallest = parent;
        if (left < this.items.length && this.priorities[left]! < this.priorities[smallest]!) smallest = left;
        if (right < this.items.length && this.priorities[right]! < this.priorities[smallest]!) smallest = right;
        if (smallest === parent) break;
        this.swap(parent, smallest);
        parent = smallest;
      }
    }
    return top;
  }

  private swap(a: number, b: number): void {
    [this.items[a], this.items[b]] = [this.items[b]!, this.items[a]!];
    [this.priorities[a], this.priorities[b]] = [this.priorities[b]!, this.priorities[a]!];
  }
}
