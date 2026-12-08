import { PLAYER } from './constants.js';

// Static world: axis-aligned boxes. Collision is 2D (XZ circle vs AABB);
// floors are flat at y=0 in this milestone.
export class World {
  constructor(level) {
    this.boxes = level.boxes;
    this.lights = level.lights;
    this.spawn = level.spawn;
    this.colliders = level.boxes
      .filter(b => b.solid !== false && b.max[1] > 0.1 && b.min[1] < PLAYER.bodyHeight)
      .map(b => ({ minX: b.min[0], maxX: b.max[0], minZ: b.min[2], maxZ: b.max[2] }));
  }

  // Push a circle out of all colliders. Returns [x, z].
  resolveCircle(x, z, r) {
    for (let iter = 0; iter < 4; iter++) {
      let moved = false;
      for (const b of this.colliders) {
        const cx = Math.min(Math.max(x, b.minX), b.maxX);
        const cz = Math.min(Math.max(z, b.minZ), b.maxZ);
        const dx = x - cx, dz = z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-12) {
          const d = Math.sqrt(d2), k = (r - d) / d;
          x += dx * k; z += dz * k;
        } else {
          // centre is inside the box: leave through the nearest face
          const l = x - b.minX, rr = b.maxX - x, t = z - b.minZ, bt = b.maxZ - z;
          const m = Math.min(l, rr, t, bt);
          if (m === l) x = b.minX - r;
          else if (m === rr) x = b.maxX + r;
          else if (m === t) z = b.minZ - r;
          else z = b.maxZ + r;
        }
        moved = true;
      }
      if (!moved) break;
    }
    return [x, z];
  }

  isFree(x, z, r) {
    for (const b of this.colliders) {
      const cx = Math.min(Math.max(x, b.minX), b.maxX);
      const cz = Math.min(Math.max(z, b.minZ), b.maxZ);
      if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return false;
    }
    return true;
  }
}
