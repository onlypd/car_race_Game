import assert from "node:assert/strict";
import { Combat } from "../src/combat";
import { racer } from "../src/shared";
for (const kind of [9, 10, 11])
  for (const rear of [true, false])
    for (const shield of [true, false]) {
      const c = new Combat(),
        p = racer("p", "Pilot", 0, 0),
        q = racer("q", "Rival", 1, 1);
      p.d = rear ? 2 : 998;
      p.x = q.x = 0;
      q.d = (p.d + (rear ? -1 : 1) * (kind === 9 ? 65 : 80) + 1000) % 1000;
      q.shield = shield ? 5 : 0;
      p.slots = [kind];
      c.use(p, 0, rear, [p, q], 1000);
      assert.equal(c.hazards.length, kind === 10 ? 5 : 1);
      for (let i = 0; i < 300; i++) c.step([p, q], 1000, 1 / 60);
      assert.equal(q.hp === 100, shield);
      assert.equal(p.hp, 100);
      assert.equal(p.hits, shield ? 0 : 1);
      assert.equal(q.blocks, shield ? 1 : 0);
      assert.equal(c.hazards.length, 0);
    }
const c = new Combat(),
  d = racer("p", "Pilot", 0, 0);
d.slots = [11];
c.use(d, 0, false, [d], 1000);
assert.equal(d.slots[0], 11);
Object.defineProperty(globalThis, "localStorage", {
  value: { getItem: () => null, setItem: () => {} },
});
const { award, profile, refresh } = await import("../src/career");
refresh();
refresh();
assert.equal(profile.coins, 100);
d.hits = 3;
d.driftMetres = 505;
award(d, 1, 8, true);
assert.equal(profile.coins, 1250);
award(d, 1, 8, true);
assert.equal(profile.coins, 1800);
assert.equal(profile.total.wins, 2);
assert.equal(profile.mastery[0], profile.xp);
refresh(new Date(Date.now() + 35 * 86400000));
assert.equal(profile.monthly.points, 0);
assert.equal(profile.weekly.online, 0);
assert.equal(profile.total.wins, 2);
console.log(
  "Hazards, shields, lap wrap, credits, mastery and mission resets passed",
);
