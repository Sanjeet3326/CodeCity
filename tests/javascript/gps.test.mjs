import assert from "node:assert/strict";
import test from "node:test";
import { destination, routeTo } from "../../src/driving/gps.mjs";
test("missing a left turn recalculates at the following cross street", () => {
  const goal = destination({ x: -2.23, z: 0 }, 27, 27);
  const first = routeTo({ x: 4.5, z: 10 }, 0, goal);
  assert.equal(first.path[1].z, 4.5);
  const after = routeTo({ x: 4.5, z: 1 }, 0, goal);
  assert.equal(after.path[1].z, -4.5);
  assert.match(after.instruction, /Left/);
  assert(routeTo(goal.stop, 0, goal).arrived);
});
test("all route segments use streets, including perimeter lanes and inner lots", () => {
  for (const w of [9, 18, 27, 99]) {
    const d = Math.max(w - 9, 9);
    for (let x = 4.5 - w / 2; x < w / 2; x += 9)
      for (let z = 4.5 - d / 2; z < d / 2; z += 9) {
        for (const shift of [0, 2.23, -2.23]) {
          const goal = destination({ x: x + shift, z }, w, d);
          for (const p of [
            { x: goal.xs[0], z: 1.1 },
            { x: -2, z: goal.zs.at(-1) },
          ]) {
            const { path } = routeTo(p, Math.PI / 2, goal);
            assert.deepEqual(path.at(-1), goal.stop);
            for (let i = 1; i < path.length; i++) {
              const a = path[i - 1],
                b = path[i];
              assert(
                (a.x === b.x && goal.xs.includes(a.x)) ||
                  (a.z === b.z && goal.zs.includes(a.z)),
              );
            }
          }
        }
      }
  }
});
