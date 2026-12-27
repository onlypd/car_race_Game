import assert from "node:assert/strict";
import {
  blank,
  cars,
  circuit,
  collide,
  kick,
  move,
  racer,
  routes,
} from "../src/shared";
import { Combat, targetFor, incomingPulse } from "../src/combat";
import { Simulation } from "../src/simulation";

const t = circuit(0),
  dt = 1 / 60;
const drive = { ...blank(), gas: 1 };
function driver(id: string, car = 0, x = 0, d = 100, v = 45) {
  return { ...racer(id, id, car, 0), x, d, v };
}
const close = (a: number, b: number) =>
  assert(Math.abs(a - b) < 1e-7, `${a} != ${b}`);
{
  const a = driver("heavy", 2, -0.88),
    b = driver("light", 1, 0.88);
  a.side = 10;
  const momentum = () => cars[a.car].mass * a.side + cars[b.car].mass * b.side;
  const before = momentum();
  collide(a, b, t.len);
  close(momentum(), before);
  close(b.x - a.x, cars[a.car].halfWidth + cars[b.car].halfWidth);
  assert(b.impact > a.impact && a.impact > 0);
  const launch = b.side;
  const origin = b.x;
  let roll = 0;
  for (let i = 0; i < 120; i++) {
    move(b, blank(), t, dt);
    roll = Math.max(roll, Math.abs(b.roll));
  }
  assert(
    roll > 0.06 &&
      roll <= 0.24 &&
      b.x - origin > 1 &&
      b.slide === 0 &&
      Math.abs(b.roll) < 0.005,
  );
  console.log("10 m/s sideswipe, 2135 kg into 1050 kg", {
    launch,
    rollDegrees: (roll * 180) / Math.PI,
    slideDistance: b.x - origin,
    recoveredSide: b.side,
  });
}
{
  const a = driver("a", 0, 0, t.len - 2, 60),
    b = driver("b", 0, 0, 2, 30);
  collide(a, b, t.len);
  close(a.v + b.v, 90);
  assert(b.v > a.v && a.pitchRate > 0 && b.pitchRate < 0);
  const old = a.v;
  collide(a, b, t.len);
  close(a.v, old);
  const c = driver("c", 0, 0, 100, 110),
    d = driver("d", 0, 0, 102.19, -13);
  collide(c, d, t.len);
  assert(c.v < 65 && d.v > 50);
  const e = driver("e", 0, 0, 100, 60),
    f = driver("f", 0, 1, 103.8, 30);
  collide(e, f, t.len);
  assert(e.side < 0 && f.side > 0 && e.v < 60);
}
{
  const wall = (side: number) => {
    const a = driver("a", 0, 7.99);
    a.side = side;
    move(a, blank(), t, dt);
    assert(a.x <= 8 && a.side < 0);
    return a;
  };
  const graze = wall(3),
    smash = wall(15);
  assert(graze.v > smash.v && smash.impact > graze.impact);
  const a = driver("a"),
    b = driver("b");
  const turn = { ...drive, turn: 0.32, drift: true };
  for (let i = 0; i < 30; i++) move(a, turn, t, 1 / 30);
  for (let i = 0; i < 60; i++) move(b, turn, t, dt);
  close(a.x, b.x);
  close(a.v, b.v);
  assert(a.driftMetres > 15);
  console.log("Wall exit speeds (m/s)", { graze: graze.v, smash: smash.v });
}
for (const mode of ["hit", "block", "miss", "wrap"]) {
  const c = new Combat(),
    a = driver("a"),
    b = driver("b", 1, 0, 144),
    f = driver("far", 1, 0, 173);
  if (mode === "block") b.shield = 1;
  if (mode === "miss") f.x = 8;
  if (mode === "wrap") {
    a.d = t.len - 20;
    b.d = 15;
    f.d = 60;
  }
  a.slots = [2, 0];
  c.use(a, 0);
  c.use(a, 1);
  assert.equal(a.boost, 0);
  assert.equal(a.slots[1], 0);
  const ds = [a, f, b];
  c.step(ds, t.len, dt);
  assert.equal(b.stun, 0);
  assert.equal(c.bolts.length, 1);
  for (let i = 0; i < 82; i++) {
    if (mode === "miss" && i >= 4) b.x = Math.min(8, b.x + 0.45);
    c.step(ds, t.len, dt);
  }
  assert.equal(c.bolts.length, 0);
  assert.equal(f.stun, 0);
  if (mode === "block") assert.equal(b.blocks, 1);
  if (mode === "miss") assert.equal(a.event, "Pulse missed");
  assert.equal(a.hits, Number(mode === "hit" || mode === "wrap"));
  assert.equal(b.hp < 100, !!a.hits);
}
{
  const c = new Combat(),
    a = driver("a"),
    b = driver("b", 0, 0, 105);
  a.slots = [3, 1];
  c.use(a, 0);
  for (let i = 0; i < 18; i++) c.step([a, b], t.len, dt);
  assert.equal(b.slip, 0);
  for (let i = 0; i < 4; i++) c.step([a, b], t.len, dt);
  assert(b.slip > 0 && a.hits === 1 && c.patches.length === 0 && a.slip === 0);
  b.slots = [4, -1];
  kick(b, 4, -8);
  c.use(b, 0);
  assert(b.slip === 0 && b.slide === 0 && b.v >= 48 && b.heal > 0);
}
console.log(
  "Contact, grip, projectiles, shield, throws, repair and cooldown passed",
);

{
  // Test real world-space heading and displacement on a bend, not just
  // monotonic progress along the spline.
  const d = t.path.findIndex((_, i) => Math.abs(t.bend(i)) > 0.009);
  const p = driver("straight", 0, 0, d, 40);
  const a = t.pose(d);
  for (let i = 0; i < 30; i++) move(p, drive, t, dt);
  const b = t.pose(p.d, p.x);
  const error = Math.abs(
    (b.x - a.x) * Math.cos(a.h) - (b.z - a.z) * Math.sin(a.h),
  );
  assert(Math.abs(p.x) > 1 && p.contacts === 0);
  assert(error < 0.02);
  close(Math.sin(b.h + p.yaw - a.h), 0);
  console.log("W on a bend, 0.5 s", { laneOffset: p.x, worldError: error });
}
{
  const straight = {
    ...t,
    bend: () => 0,
    pose: () => ({ ...t.pose(0), h: 0 }),
    ramps: [],
  };
  for (let car = 0; car < cars.length; car++) {
    const p = driver("weave", car, 0, 0, 0);
    move(p, drive, straight, dt);
    assert(p.throttle > 0 && p.throttle < 0.2);
    let n = 1;
    const target = cars[car].max < 100 ? 40 : 100;
    while (p.v < target / 3.6 && n++ < 960) move(p, drive, straight, dt);
    assert(n < 960);
    assert(Math.abs(n * dt - cars[car].sprint) < 0.02, cars[car].name);
    const start = p.d;
    for (let j = 0; j < 10; j++) {
      const turn = j % 2 ? 1 : -1;
      for (let i = 0; i < 9; i++) {
        const d = p.d,
          v = p.v,
          yaw = p.yaw;
        move(p, { ...drive, turn }, straight, dt);
        assert(p.d > d && p.d - d < 1.2 && Math.abs(p.v - v) < 0.45);
        assert(Math.abs(p.yaw - yaw) < 0.03);
      }
      assert(Math.sign(p.steer) === turn);
    }
    assert(p.contacts === 0);

    console.log(
      cars[car].name,
      "0–" + target + " km/h and 10 alternating W+A / W+D inputs",
      { seconds: n / 60, progress: p.d - start },
    );
  }
}
{
  const p = driver("ramp", 1, t.ramps[0].x, t.ramps[0].d - 3, 56);
  let apex = 0;
  for (let n = 0; n < 120; n++) {
    move(p, drive, t, dt);
    apex = Math.max(apex, p.lift);
  }
  assert(apex > 2.4 && p.jumps === 1 && !p.air && p.lift === 0);
  console.log("Ramp takeoff and landing, apex in m", apex);
}
for (const dir of [-1, 1]) {
  const a = driver("cast"),
    b = driver("moving", 1, 3, a.d + dir * 42),
    far = driver("distant", 1, 0, a.d + dir * 201, 0);
  const ds = [a, b, far];
  const c = new Combat();
  b.side = 7;
  a.slots = [2, 2];
  assert.equal(targetFor(a, ds, t.len, dir), b);
  assert.equal(targetFor(a, ds, t.len, -dir), undefined);
  c.use(a, 0, dir < 0);
  for (let i = 0; i < 23; i++) {
    c.step(ds, t.len, dt);
    if (i === 0) {
      assert(incomingPulse(b, c.bolts, t.len));
      assert(!incomingPulse({ ...b, shield: 1 }, c.bolts, t.len));
      assert(!incomingPulse({ ...b, d: a.d + dir * 160 }, c.bolts, t.len));
      assert(!incomingPulse(a, c.bolts, t.len));
      assert(!incomingPulse(far, c.bolts, t.len));
    }
    b.x += b.side * dt;
    b.d += b.v * dt;
    a.d += a.v * dt;
  }
  assert.equal(a.hits, 1);
  assert(b.pulseLock > 0 && !far.pulseLock);
  a.cd = 0;
  far.d = a.d + dir * 201;
  c.use(a, 1, dir < 0);
  for (let i = 0; i < 82; i++) c.step([a, far], t.len, dt);
  assert.equal(far.stun, 0);
  assert.equal(a.event, "Pulse missed");
}
{
  const a = driver("caster", 1, 1, t.len - 10),
    b = driver("victim", 1, 1, 190),
    late = driver("late", 1, -6, 190);
  const c = new Combat();
  a.slots = [6, -1];
  c.use(a, 0);
  close(c.storms[0].d, a.d + 200);
  const advance = (n: number) => {
    while (n--) c.step([a, b, late], t.len, dt);
  };
  advance(33);
  assert.equal(b.slow, 0);
  advance(1);
  close(b.slow, 1);
  assert.equal(b.pulseLock, 0);
  assert.equal(c.bursts.filter((b) => b.kind === "strike").length, 3);
  assert(b.v < 30 && a.hits === 1);
  advance(59);
  assert(b.slow > 0);
  advance(1);
  close(b.slow, 0);
  late.x = 1;
  advance(1);
  close(late.slow, 1);
  assert.equal(a.hits, 2);
  advance(358);
  assert.equal(c.storms.length, 1);
  advance(2);
  assert.equal(c.storms.length, 0);
  assert.equal(c.bursts.filter((b) => b.kind === "strike").length, 3);
}
{
  const game = new Simulation({ track: 0, laps: 1 });
  const p = driver("p", 0, -4, 100, 0),
    leader = driver("leader", 0, -4, 124, 0);
  game.phase = "race";
  game.drivers = [p, leader];
  game.drops = t.drops.map(() => 0);
  game.tick(dt);
  close(game.drops[0], 0.7);
  p.d = 105;
  for (let i = 0; i < 41; i++) game.tick(dt);
  assert(game.drops[0] > 0);
  game.tick(dt);
  close(game.drops[0], 0);
  p.slots = [5, -1];
  p.draft = 0;
  game.commands.use({ sessionId: p.id }, { slot: 0 });
  assert.equal(p.charge, 10);
  for (let i = 0; i < 47; i++) game.tick(dt);
  assert.equal(p.tow, 0);
  game.tick(dt);
  close(p.tow, 3.4);
  close(p.boost, 3.4);
  assert.equal(p.charge, 0);
}
console.log(
  "Pulse tracking, range, three strikes, 1 s slow, pickup respawn and Slingshot passed",
);
{
  const p = driver("rail", 1, 7.99, 100, 45);
  p.yaw = 0.13;
  for (let i = 0; i < 90; i++) move(p, drive, t, dt);
  const afterScrape = p.v;
  assert(p.x > 7.9 && afterScrape < 40);
  for (let i = 0; i < 25; i++) move(p, { ...drive, turn: -1 }, t, dt);
  assert(p.x < 6 && p.v > afterScrape);
  console.log("Barrier drag and steering recovery passed");
}

for (const i of routes.keys()) {
  const track = circuit(i);
  for (const turn of [-1, 1]) {
    let d = 0;
    for (let j = 1; j < track.len; j++)
      if (turn * track.bend(j) > turn * track.bend(d)) d = j;
    for (let car = 0; car < cars.length; car++) {
      const edge = turn > 0 ? -track.bounds(d).left : track.bounds(d).right;
      const p = driver("rail", car, -edge * turn, d, 68);
      p.yaw = -turn * 0.25;
      p.steer = -turn;
      p.slide = 0.5;
      for (let j = 0; j < 30; j++) move(p, { ...drive, turn }, track, dt);
      assert(
        (turn > 0
          ? p.x - track.bounds(p.d).left
          : track.bounds(p.d).right - p.x) > 0.5,
        JSON.stringify({ i, car, turn, x: p.x }),
      );
    }
  }
}
console.log(
  cars.length * routes.length * 2,
  "outside barrier recoveries with held throttle passed",
);
{
  const game = new Simulation({ track: 0, laps: 1 });
  const p = driver("player"),
    ahead = driver("front", 0, 1, 114),
    rear = driver("back", 0, 1, 86);
  game.phase = "race";
  game.drivers = [p, ahead, rear];
  assert.equal(p.slots.length, 3);
  p.slots = [7, 6, 8];
  const use = (slot: number, backward = false) => {
    p.cd = 0;
    game.commands.use({ sessionId: p.id }, { slot, backward });
  };
  use(2, true);
  assert(rear.stun > 0 && ahead.stun === 0 && p.slots[2] === -1);
  use(1, true);
  close(game.combat.storms[0].d, -100);
  use(0);
  move(p, drive, t, 0.3);
  assert(p.air && p.lift > 2);
  move(p, drive, t, 1.1);
  assert(!p.air && p.lift === 0);
}
{
  const c = new Combat(),
    a = driver("caster"),
    b = driver("rival", 1, 6, 299),
    far = driver("other", 2, 0, 300);
  a.slots = [2];
  c.use(a, 0);
  const ds = [a, b, far];
  for (let i = 0; i < 76 && !b.pulseLock; i++) {
    c.step(ds, t.len, dt);
    for (const p of ds) p.d += p.v * dt;
  }
  assert.equal(b.pulseLock, 1);
  assert.equal(b.slow, 0);
  assert.equal(b.v, 0);
  assert(b.hp < 100);
  assert.equal(far.hp, 100);
  const before = b.d;
  for (let i = 0; i < 59; i++) {
    c.step(ds, t.len, dt);
    move(b, drive, t, dt);
  }
  assert.equal(b.d, before);
  assert(b.pulseLock > 0);
  c.step(ds, t.len, dt);
  assert.equal(b.pulseLock, 0);
  move(b, drive, t, dt);
  assert(b.v > 0);
  assert.equal(b.slow, 0);
}
{
  const game = new Simulation({ track: 0, laps: 1 }),
    p = driver("local");
  game.drivers = [p];
  game.phase = "race";
  game.drops = t.drops.map(() => 0);
  p.hp = 10;
  kick(p, 12, -10);
  assert.equal(p.wreck, 2);
  assert.equal(p.hp, 0);
  const start = p.d;
  for (let i = 0; i < 120; i++) game.tick(dt);
  assert.equal(p.d, start);
  assert.equal(p.hp, 60);
  p.hp = 10;
  kick(p, 12, -10);
  p.slots = [4];
  game.combat.use(p, 0);
  assert.equal(p.hp, 100);
  assert.equal(p.wreck, 0);
  console.log("199 m Pulse, freeze, wreck, recovery and Repair passed");
}
// A distant rival accelerating around a bend and drifting out to the rail.
for (const dir of [-1, 1]) {
  const a = driver("shooter", 0, -7, t.len - 100),
    b = driver("rival", 1, 3, a.d + dir * 200, 72);
  const c = new Combat();
  a.slots = [2];
  c.use(a, 0, dir < 0);
  for (let i = 0; i < 76 && !a.hits; i++) {
    b.side = b.x < 8 ? 20 : 0;
    c.step([a, b], t.len, dt);
    b.x = Math.min(8, b.x + b.side * dt);
    b.d += (b.v + dir * 8) * dt;
  }
  assert.equal(a.hits, 1, "200 m moving target, direction " + dir);
}
// A stopped car pointing into a barrier must be able to pull away,
// including the two faces of the split road on Metro Afterhours.
for (const [course, d, x, normal] of [
  [0, 100, 8, -1],
  [0, 100, -8, 1],
  [4, 4310, 3.1, 1],
  [4, 4310, 0.9, -1],
]) {
  const track = circuit(course);
  for (let car = 0; car < cars.length; car++) {
    const p = driver("pinned", car, x, d, 0);
    p.yaw = -normal * 1.2;
    p.steer = -normal;
    p.slide = 0.5;
    // Compare clearance after the same distance, allowing slower vehicles time to launch.
    for (let i = 0; i < 150 && p.d < d + 4; i++)
      move(p, { ...drive, turn: normal }, track, dt);
    assert(
      (p.x - x) * normal > 0.85 && p.d > d + 2,
      JSON.stringify({ course, car, x, end: p.x, v: p.v }),
    );
  }
}
console.log(
  cars.length * 4,
  "stopped barrier and central divider recoveries passed",
);

{
  const hill = circuit(8);
  // The previous fixed rails trapped cars here even on the open shoulder.
  assert(hill.bounds(600).left < -9 && hill.bounds(600).right > 9);
  assert(hill.pose(600, 6).y - hill.pose(600, -6).y > 1);
  for (const x of [-8, 8]) {
    const p = driver("shoulder", 5, x, 600, 18);
    move(p, drive, hill, dt);
    assert(Math.abs(p.x - x) < 0.05 && !p.contacts && p.hp === 100);
  }
  assert.deepEqual(hill.bounds(-0.5), hill.bounds(hill.len - 0.5));
  console.log("Apricot Hill bank, shoulder clearance and start seam passed");
}

for (const division of ["S", "A", "B"]) {
  const race = new Simulation({ division, bots: 7 });
  const host = { sessionId: "host" };
  const car = cars.findIndex(c => c.division === division);
  const other = cars.findIndex(c => c.division !== division);
  assert.throws(() => race.onJoin({ sessionId: "wrong" }, { car: other }), /requires class/);
  assert.equal(race.host, "");
  race.onJoin(host, { car });
  race.commands.ready(host);
  race.commands.start(host);
  assert.equal(race.drivers.length, 8);
  assert(race.drivers.every(p => cars[p.car].division === division));
}
