import assert from "node:assert/strict";
import {
  blank,
  cars,
  circuit,
  collide,
  kick,
  move,
  racer,
} from "../src/shared";
import { Combat } from "../src/combat";

const t = circuit(0),
  dt = 1 / 60;
const drive = { ...blank(), gas: 1 };
function driver(id: string, car = 0, x = 0, d = 100, v = 45) {
  return { ...racer(id, id, car, 0), x, d, v };
}
const close = (a: number, b: number) =>
  assert(Math.abs(a - b) < 1e-7, `${a} != ${b}`);
{
  const a = driver("heavy", 2, -0.95),
    b = driver("light", 1, 0.95);
  a.side = 10;
  const momentum = () => cars[a.car].mass * a.side + cars[b.car].mass * b.side;
  const before = momentum();
  collide(a, b, t.len);
  close(momentum(), before);
  close(b.x - a.x, 2);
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
  console.log("10 m/s sideswipe, 1820 kg into 1130 kg", {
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
  if (mode === "miss") b.x = f.x = 4;
  for (let i = 0; i < 42; i++) c.step(ds, t.len, dt);
  assert.equal(c.bolts.length, 0);
  assert.equal(f.stun, 0);
  if (mode === "block") assert.equal(b.blocks, 1);
  if (mode === "miss") assert.equal(a.event, "Pulse missed");
  assert.equal(a.hits, Number(mode === "hit" || mode === "wrap"));
  assert.equal(b.stun > 0, !!a.hits);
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
