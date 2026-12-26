import assert from "node:assert/strict";
import { circuit, pilot, move, racer, cars, routes } from "../src/shared";
for (let i = 0; i < routes.length; i++) {
  const t = circuit(i);
  let distance = 0;
  for (let j = 0; j < t.len; j++) {
    const a = t.pose(j),
      b = t.pose(j + 1);
    distance += Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  }
  assert(Math.abs(distance - t.len) < 0.1);
  const laps = cars.map((car, j) => {
    const p = racer("pilot", "pilot", j, 0);
    let n = 0;
    while (p.d < t.len && n < 36000) {
      move(p, pilot(p, t), t, 1 / 60);
      n++;
      assert(
        Number.isFinite(p.d) &&
          p.x >= t.bounds(p.d).left &&
          p.x <= t.bounds(p.d).right,
      );
    }
    assert(p.d >= t.len, car.name);
    return { car: car.name, time: +(n / 60).toFixed(2), walls: p.contacts };
  });
  console.log(routes[i], distance.toFixed(2), laps);
  assert(laps.every((l) => l.walls === 0));
}
