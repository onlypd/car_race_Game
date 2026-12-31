import assert from "node:assert/strict";
import { aggregate } from "../src/relief";
import {
  blank,
  cars,
  circuit,
  move,
  racer,
  ripple,
  routes,
} from "../src/shared";
const maps = aggregate(64);
assert.deepEqual(aggregate(64), maps);
for (const m of Object.values(maps)) assert(new Set(m).size > 16);
for (let id = 0; id < routes.length; id++) {
  const t = circuit(id);
  assert(Math.abs(ripple(0, 1, t) - ripple(t.len, 1, t)) < 1e-9);
  for (let car = 0; car < cars.length; car++) {
    const p = racer("test", "Pilot", car, 0);
    p.lift = 1;
    p.vy = -8;
    p.air = true;
    let min = 0;
    for (let i = 0; i < 180; i++) {
      move(p, blank(), t, 1 / 60);
      assert(p.heave >= -0.075 && p.heave <= 0.052);
      min = Math.min(min, p.heave);
    }
    assert(min < -0.02);
    assert(Math.abs(p.heaveRate) < 0.001);
  }
}
console.log(
  "Surface maps, seam continuity, landing compression and settling passed",
);
