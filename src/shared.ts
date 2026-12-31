import surface from "./surface.json";
import { apricot } from "./apricot";
import { cars } from "./vehicles";
export { cars };
export const clamp = (n: number, a = -1, b = 1) => Math.max(a, Math.min(n, b)),
  mod = (n: number, l: number) => ((n % l) + l) % l;
export const routes = [
  "Breakwater Run",
  "Night Freight",
  "Red Mesa Relay",
  "Pinecrest Pass",
  "Metro Afterhours",
  "Mumbai Switchback",
  "Glacier Crown",
  "Inferno Rift",
  "Apricot Hill Raceway",
];
export const lengths = [
  5500,
  5000,
  7000,
  6000,
  6500,
  4900,
  5800,
  5300,
  apricot.length,
];
const layouts = [
  [
    [0, -5],
    [0, 0],
    [0, 7],
    [3, 11],
    [8, 12],
    [11, 10],
    [11, 7],
    [8, 4],
    [6, 4],
    [6, 1],
    [10, -2],
    [10, -6],
    [7, -8],
    [0, -8],
  ],
  [
    [0, -4],
    [0, 0],
    [0, 9],
    [2, 10],
    [6, 10],
    [6, 7],
    [2.3, 7],
    [2.3, 5],
    [10, 5],
    [11, 2],
    [9, 1],
    [6, 1],
    [6, -3],
    [9, -3],
    [9, -6],
    [0, -6],
  ],
  [
    [0, -4],
    [0, 0],
    [0, 14],
    [3, 18],
    [11, 18],
    [12, 15],
    [11, 13],
    [5, 12],
    [5, 10],
    [12, 8],
    [13, 4],
    [10, 1],
    [6, 1],
    [4, -5],
    [0, -7],
  ],
  [
    [0, -3],
    [0, 0],
    [0, 6],
    [2, 9],
    [8, 10],
    [10, 8],
    [9, 7],
    [3, 7],
    [2, 5],
    [10, 5],
    [13, 3],
    [12, 1],
    [6, 2],
    [4, 1],
    [7, -1],
    [10, -4],
    [7, -6],
    [1, -6],
  ],
  [
    [0, -3],
    [0, 0],
    [0, 11],
    [3, 13],
    [8, 13],
    [8, 8],
    [13, 8],
    [13, 2],
    [10, 2],
    [10, 5],
    [5, 5],
    [5, 0],
    [12, -1],
    [12, -5],
    [3, -6],
    [0, -5],
  ],
  [
    [0, -4],
    [0, 0],
    [0, 8],
    [3, 8],
    [3, 3],
    [6, 3],
    [6, 10],
    [11, 10],
    [11, 7],
    [8, 7],
    [8, 5],
    [14, 5],
    [14, 1],
    [10, 1],
    [10, -2],
    [14, -2],
    [14, -5],
    [6, -5],
    [6, 0],
    [3, 0],
    [3, -4],
  ],
  [
    [0, -6],
    [0, 0],
    [0, 9],
    [5, 13],
    [10, 12],
    [13, 7],
    [9, 3],
    [4, 6],
    [3, 2],
    [9, 0],
    [13, -5],
    [10, -9],
    [4, -7],
  ],
  [
    [0, -4],
    [0, 0],
    [0, 9],
    [3, 12],
    [10, 11],
    [12, 6],
    [7, 6],
    [4, 9],
    [3, 3],
    [12, 2],
    [13, -3],
    [7, -2],
    [8, -6],
    [3, -8],
  ],
];
export const jump = { length: 16, halfWidth: 2.55, slope: 0.115 };
function generatedPath(id: number) {
  const a = layouts[id],
    len = lengths[id];
  const points: number[][] = [],
    dist: number[] = [];
  let sum = 0;
  for (let i = 0; i <= a.length * 150; i++) {
    let k = Math.floor(i / 150),
      t = i / 150 - k;
    let p = [0, 1].map((j) =>
      [
        (1 - t) ** 3,
        4 - 6 * t * t + 3 * t ** 3,
        1 + 3 * t + 3 * t * t - 3 * t ** 3,
        t ** 3,
      ].reduce((v, w, h) => v + (w * a[(k + h) % a.length][j]) / 6, 0),
    );
    if (i) sum += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]);
    points.push(p);
    dist.push(sum);
  }
  let k = 0;
  const height = (u: number) => {
    const peak = (x: number, w: number) =>
      Math.exp(-((Math.sin(Math.PI * (u - x)) / w) ** 2));
    return [
      4 + 34 * peak(0.24, 0.32),
      3 + 2 * peak(0.55, 0.4),
      12 + 67 * peak(0.255, 0.44) + 25 * peak(0.74, 0.3),
      7 + 95 * peak(0.45, 0.8),
      9 - 7 * peak(0.34, 0.22),
      5 + 12 * peak(0.57, 0.41),
      18 + 75 * peak(0.35, 0.56),
      14 + 46 * peak(0.74, 0.38) + 30 * peak(0.24, 0.35),
    ][id];
  };
  // Resample by 3D arc length
  let scale = len / sum;
  for (let j = 0; j < 3; j++) {
    let prev = 0;
    for (let i = 1; i < points.length; i++) {
      let u = i / (points.length - 1);
      dist[i] = prev += Math.hypot(
        (points[i][0] - points[i - 1][0]) * scale,
        (points[i][1] - points[i - 1][1]) * scale,
        height(u) - height((i - 1) / (points.length - 1)),
      );
    }
    scale *= len / prev;
  }
  return Array.from({ length: len }, (_, i) => {
    while (dist[k + 1] < i) k++;
    let t = (i - dist[k]) / (dist[k + 1] - dist[k]);
    const coord = (j: number) =>
      (points[k][j] * (1 - t) + points[k + 1][j] * t) * scale;
    return {
      x: coord(0),
      y: height((k + t) / (points.length - 1)),
      z: coord(1),
    };
  });
}
export function circuit(id: number) {
  const len = lengths[id];
  const path =
    id === 8 ? apricot.map(([x, y, z]) => ({ x, y, z })) : generatedPath(id);
  function at(d: number) {
    return path[mod(Math.round(d), len)];
  }
  function angle(d: number) {
    let p = at(d - 3),
      q = at(d + 3);
    return Math.atan2(q.x - p.x, q.z - p.z);
  }
  const bends = path.map((_, i) => Math.sin(angle(i + 7) - angle(i - 7)) / 14);
  const bend = (d: number) => bends[mod(Math.round(d), len)];
  function bounds(d: number) {
    if (id !== 8) return { left: -8, right: 8 };
    const i = Math.floor(d),
      u = d - i,
      a = surface[mod(i, len)],
      b = surface[mod(i + 1, len)];
    return {
      left: -(a[0] * (1 - u) + b[0] * u),
      right: a[1] * (1 - u) + b[1] * u,
    };
  }
  // Baked cross sections store centimetres above the centre line at 2 m intervals.
  function offset(i: number, x: number) {
    const row = surface[mod(i, len)],
      k = clamp(x / 2 + 8, 0, 16),
      j = Math.min(15, Math.floor(k));
    return (row[j + 2] + (row[j + 3] - row[j + 2]) * (k - j)) * 0.01;
  }
  function pose(d: number, x = 0) {
    let f = Math.floor(d),
      p = at(f),
      q = at(f + 1),
      u = d - f,
      h = angle(f) + u * Math.sin(angle(f + 1) - angle(f));
    return {
      x: p.x + (q.x - p.x) * u + x * Math.cos(h),
      z: p.z + (q.z - p.z) * u - x * Math.sin(h),
      y:
        p.y +
        (q.y - p.y) * u +
        (id === 8 ? offset(f, x) * (1 - u) + offset(f + 1, x) * u : 0),
      h,
    };
  }
  const drops = Array.from({ length: Math.floor(len / 240) }, (_, i) =>
    [-4, 0, 4].map((x, j) => ({
      x,
      d: 100 + i * 240,
      item: (i + j) % items.length,
    })),
  ).flat();
  const ramps: { d: number; x: number }[] = [];
  for (let start = 160; start < len - 210; start += 780) {
    for (let d = start; d < Math.min(len - 150, start + 520); d += 8) {
      if (id === 4 && d > 4050 && d < 4530) continue;
      if (
        mod(d - 100, 240) > 120 ||
        [0, 20, 40, 60, 90, 120, 150].some(
          (v) => Math.abs(bend(d + v)) > 0.0011,
        )
      )
        continue;
      ramps.push({ d, x: [-4.6, 4.6, 0][ramps.length % 3] });
      break;
    }
  }
  if (id === 5)
    for (const d of [1160, 2550, 3860])
      ramps.push({ d, x: d === 2550 ? -4.6 : 4.6 });
  return { len, path, pose, bend, drops, ramps, id, bounds };
}
export type Track = ReturnType<typeof circuit>;
export const blank = () => ({ gas: 0, brake: 0, turn: 0, drift: false });
export type Input = ReturnType<typeof blank>;
export function racer(
  id: string,
  name: string,
  car: number,
  i: number,
  bot = false,
) {
  return {
    id,
    name,
    car,
    bot,
    ready: bot,
    online: true,
    retired: false,
    loaded: bot,
    d: -7 * Math.floor(i / 2),
    x: i % 2 ? 4 : -4,
    v: 0,
    yaw: 0,
    travel: 0,
    steer: 0,
    throttle: 0,
    slow: 0,
    air: false,
    lift: 0,
    vy: 0,
    jumps: 0,
    side: 0,
    roll: 0,
    rollRate: 0,
    pitch: 0,
    pitchRate: 0,
    heave: 0,
    heaveRate: 0,
    hp: 100,
    wreck: 0,
    pulseLock: 0,
    slide: 0,
    rail: 0,
    impact: 0,
    contacts: 0,
    hardest: 0,
    driftMetres: 0,
    hits: 0,
    blocks: 0,
    tow: 0,
    heal: 0,
    lap: 0,
    gate: 0,
    slots: [-1, -1, -1],
    shunts: 0,
    boost: 0,
    shield: 0,
    slip: 0,
    stun: 0,
    draft: 0,
    charge: 0,
    finish: 0,
    event: "",
    seq: 0,
    braking: false,
    drifting: false,
    cd: 0,
    hit: 0,
    reset: 0,
    uses: 0,
  };
}
export type Driver = ReturnType<typeof racer>;
// Distances in metres, velocity in m/s. A short loss of grip lets an
// impulse run its course instead of steering assistance cancelling it.
export function damage(p: Driver, amount: number) {
  if (p.finish || p.wreck) return;
  p.hp = Math.max(0, p.hp - Math.round(amount));
  if (!p.hp) {
    p.wreck = 2;
    p.v = p.side = p.boost = p.tow = p.lift = p.vy = 0;
    p.air = false;
    p.roll = 0.28;
  }
}
export function kick(p: Driver, lateral: number, forward: number) {
  lateral = clamp(p.side + lateral, -28, 28) - p.side;
  forward = clamp(p.v + forward, -13, 115) - p.v;
  const strength = Math.hypot(lateral, forward);
  p.side += lateral;
  p.v += forward;
  p.hardest = Math.max(p.hardest, strength);
  const severity = clamp(strength / 17, 0, 1);
  if (strength < 1.6) return;
  p.rollRate = clamp(p.rollRate + lateral * 0.39, -5, 5);
  p.pitchRate = clamp(p.pitchRate - forward * 0.13, -1.8, 1.8);
  p.slide = Math.max(p.slide, 0.12 + 0.46 * severity);
  if (!p.hit || strength > p.impact * 1.25) {
    damage(p, Math.min(36, strength * 1.55));
    p.hit = 0.48;
    p.impact = strength;
    p.contacts++;
  }
}

export const gapOnTrack = (d: number, length: number) =>
  mod(d + length / 2, length) - length / 2;

// Parallel capsules fitted to the vehicle bodies. Rounded bumpers
// convert off-centre shunts into lateral impulses. Settle overlap even
// when the cars are separating, without applying a second impulse.
export function collide(a: Driver, b: Driver, length: number, track?: Track) {
  if (a.wreck || b.wreck || a.pulseLock || b.pulseLock) return;
  if (Math.abs(a.lift - b.lift) > 1.45) return;
  const dx = b.x - a.x;
  const width = cars[a.car].halfWidth + cars[b.car].halfWidth;
  const span = cars[a.car].halfLength + cars[b.car].halfLength;
  if (Math.abs(dx) >= width) return;
  const gap = gapOnTrack(b.d - a.d, length);
  if (Math.abs(gap) >= span) return;
  // A head-on pair can close just over 2 m per step. Use the
  // bumper normal if they entered the straight section in one step.
  const fast = (a.v - b.v) * Math.sign(gap) > 100 && Math.abs(gap) > 1.9;
  const dz =
    Math.sign(gap) * Math.max(fast ? 0.5 : 0, Math.abs(gap) - (span - width));
  const r = Math.hypot(dx, dz);
  if (r >= width) return;
  const nx = r ? dx / r : a.id < b.id ? 1 : -1,
    nz = r ? dz / r : 0;
  const ma = cars[a.car].mass,
    mb = cars[b.car].mass,
    f = mb / (ma + mb);
  const depth = width - r;
  const l = track?.bounds(a.d),
    rb = track?.bounds(b.d);
  a.x = clamp(a.x - depth * nx * f, l?.left ?? -8, l?.right ?? 8);
  b.x = clamp(b.x + depth * nx * (1 - f), rb?.left ?? -8, rb?.right ?? 8);
  a.d -= depth * nz * f;
  b.d += depth * nz * (1 - f);
  const closing = (a.side - b.side) * nx + (a.v - b.v) * nz;
  if (closing <= 0) return;
  if (closing > 1.6) {
    a.shunts++;
    b.shunts++;
  }
  const impulse = closing * 1.24;
  kick(a, -nx * impulse * f, -nz * impulse * f);
  kick(b, nx * impulse * (1 - f), nz * impulse * (1 - f));
}
function barrier(
  p: Driver,
  edge: number,
  normal: number,
  dt: number,
  solid = true,
) {
  p.x = edge;
  const speed = -p.side * normal;
  if (speed <= 0) return;
  const loss = Math.min(0.33, 0.003 * speed + 0.015 * Math.max(0, speed - 2));
  // Open runoff has a soft limit. Only a measured wall can cause impact damage.
  if (solid) kick(p, normal * speed * 1.28, -p.v * loss);
  else p.side = 0;
  // A glancing blow removes some outward yaw. Sustained contact
  // scrubs speed until the driver steers away from the rail.
  const outward = -normal * Math.sign(p.v) * p.yaw;
  if (outward > 0) {
    p.v *= Math.exp(-dt * (0.42 + outward * 0.85));
    p.yaw = clamp(p.yaw * Math.exp(-dt * 2.8 - speed * 0.024), -0.16, 0.16);
  }
  // Do not suppress countersteering on successive barrier contacts.
  if (p.steer * normal < 0) p.steer *= 0.35;
  p.travel = Math.asin(clamp(p.side / (p.v || 1)));
}

// Bound the step for both client prediction and the server simulation.
export function move(p: Driver, input: Input, track: Track, dt: number) {
  if (p.wreck || p.pulseLock) return;
  const steps = Math.ceil(dt * 60);
  for (let i = 0; i < steps; i++) integrate(p, input, track, dt / steps);
}
// The road provides a coordinate system, not a steering assist. Yaw is
// the car's heading relative to the current tangent. The difference
// between tyre direction and actual motion is the slip angle.
// Height under each contact patch, metres. Periodic across the lap seam.
export function ripple(d: number, x: number, t: Track) {
  const a = (2 * Math.PI * d) / t.len;
  return (
    (t.id === 2 || t.id === 6 ? 0.018 : 0.01) *
    (Math.sin(a * 273 + x * 0.57) + 0.41 * Math.sin(a * 639 - x * 1.3))
  );
}
export function grip(p: Driver, t: Track) {
  return (
    (cars[p.car].grip + cars[p.car].aero * Math.min(1, (p.v / 80) ** 2)) *
    (t.id === 6 ? 0.7 : t.id === 1 ? 0.93 : 1) *
    (p.slip ? 0.42 : 1)
  );
}
export function steeringRate(p: Driver, t: Track) {
  const speed = Math.abs(p.v),
    c = cars[p.car];
  return Math.min(
    (speed * 0.235) / c.wheelbase,
    1.38,
    ((39 + c.steer * 1.7) * grip(p, t)) / Math.max(1, speed),
  );
}
export function roadSpeed(p: Driver, t: Track) {
  return (p.v * Math.cos(p.travel)) / Math.max(0.58, 1 - t.bend(p.d) * p.x);
}
export function gear(p: Driver) {
  return Math.min(
    cars[p.car].gears,
    1 +
      Math.floor(((Math.abs(p.v) * 3.6) / cars[p.car].max) * cars[p.car].gears),
  );
}
export function tach(p: Driver) {
  const c = cars[p.car],
    band = gear(p),
    limit =
      c.asset === "f1-2022"
        ? 12500
        : c.cc > 2700 && c.type.includes("4×4")
          ? 4600
          : 7400;
  const fraction = ((Math.abs(p.v) * 3.6) / c.max) * c.gears;
  return Math.round(
    limit *
      clamp((fraction + 0.25) / (band + 0.25), 0.13 + 0.08 * p.throttle, 1),
  );
}
function integrate(p: Driver, input: Input, track: Track, dt: number) {
  const c = cars[p.car],
    speed = Math.abs(p.v),
    dir = p.v < 0 ? -1 : 1;
  const prior = track.pose(p.d);
  const approach = (from: number, to: number, rate: number) =>
    from + (to - from) * (1 - Math.exp(-dt * rate));
  p.hit = Math.max(0, p.hit - dt);
  p.slide = Math.max(0, p.slide - dt);
  p.braking = input.brake > 0.1;
  p.drifting = input.drift && p.v > 12 && !p.air;
  p.throttle = approach(p.throttle, input.gas, input.gas > p.throttle ? 6 : 12);
  p.steer = approach(
    p.steer,
    input.turn,
    (input.turn * p.steer < 0 ? 3 : 2) * c.steer,
  );
  const g = grip(p, track);
  const base = c.max / 3.6;
  const vmax = base + (p.tow ? 32 : p.boost ? 23 : p.draft > 0.1 ? 7 : 0);
  const rpm = speed / base;
  // Limit launch by traction, then by available power at the wheels.
  // At terminal speed the road load balances full throttle.
  const power = (c.kw * 850) / c.mass;
  const front = c.type.includes("FWD"),
    rear = c.type.includes("RWD");
  const launch =
    1 -
    Math.abs(p.steer) *
      (front ? 0.08 : rear ? 0.04 : 0) *
      Math.max(0, 1 - speed / 18);
  const drive =
    launch *
    Math.min(
      c.acc * (0.88 + 0.12 * Math.min(1, speed / 12)),
      power / Math.max(1, speed),
    );
  const drag = 0.15 + (Math.min(c.acc, power / base) - 0.15) * rpm * rpm;
  const brake = c.brake * (1 + c.aero * rpm * rpm * 2);
  const rolling =
    drag +
    (p.drifting ? 4 : 0) +
    (p.stun ? 26 : 0) +
    (p.slow ? 16 : 0) +
    Math.abs(p.steer) * speed * 0.037;
  const force =
    p.throttle * (p.v < 0 ? c.brake : drive) * (p.slow ? 0.35 : 1) -
    input.brake * (p.v > 0 ? brake * Math.min(1, g) : 8) +
    (!p.slow ? (p.tow ? 38 : p.boost ? 24 : 0) : 0) -
    dir * Math.min(rolling, speed / dt);
  const next = clamp(p.v + force * dt, -13, Math.max(vmax, p.v - 13 * dt));
  // Use the nearest actual barrier face, including the central divider.
  const segment = mod(p.d, track.len);
  const split = track.id === 4 && segment >= 4240 && segment < 4530;
  const limits = track.bounds(p.d);
  const left = split && p.x > 2 ? 3.1 : limits.left;
  const right = split && p.x <= 2 ? 0.9 : limits.right;
  const normal = p.x - left < right - p.x ? 1 : -1;
  const clearance = Math.min(p.x - left, right - p.x);
  const inwardInput = input.turn * normal > 0;
  p.rail =
    inwardInput && (clearance < 1.5 || (track.id === 8 && p.rail > 0))
      ? clearance < 0.12
        ? 0.38
        : Math.max(0, p.rail - dt)
      : 0;
  const escape = !p.air && p.rail > 0;
  if (escape) {
    p.slide = 0;
    p.steer = normal * Math.max(normal * p.steer, Math.abs(input.turn) * 0.91);
  }
  const traction = p.air ? 0 : 1 - 0.94 * clamp(p.slide / 0.24, 0, 1);
  const rate =
    steeringRate(p, track) *
    p.steer *
    dir *
    (p.drifting ? c.drift : 1) *
    (1 + p.throttle * (rear ? 0.045 : front ? -0.045 : 0)) *
    (escape ? 1 : traction);
  if (escape) {
    // Restore wheel authority when the outside rail is carrying the car through a tight turn.
    const inward = normal;
    p.yaw =
      inward *
      Math.max(
        0.19 * Math.abs(input.turn) * (1 - clamp(speed / 25, 0, 1)),
        inward * p.yaw,
      );

    p.yaw +=
      inward *
      Math.abs(input.turn) *
      clamp(inward * track.bend(p.d) * roadSpeed(p, track), 0, 2.1) *
      dt;
  }
  p.yaw += rate * dt;
  // Move the velocity towards the wheel heading, within the available
  // tyre force. Handbrake releases the rear axle and permits oversteer.
  const oldSide = p.side;

  // The barrier supplies the normal force while the tyres pull away.
  const support = escape ? Math.abs(track.bend(p.d)) * speed * speed : 0;
  const lateralLimit = dt * ((p.drifting ? 34 : 68) * g * traction + support);
  const response =
    (p.drifting
      ? c.slideResponse * (rear ? 0.88 : front ? 1.14 : 1)
      : c.recovery + 5) *
    g *
    traction;
  const wanted = approach(p.side, p.v * Math.sin(p.yaw), response) - p.side;
  let lateral = p.side + clamp(wanted, -lateralLimit, lateralLimit);
  if (escape) {
    const release = Math.min(5, speed * 0.25) * Math.abs(input.turn);
    lateral =
      normal *
      Math.max(
        normal * lateral,
        Math.min(release, Math.max(0, normal * oldSide) + dt * (support + 11)),
      );
  }
  p.travel = Math.asin(
    clamp(lateral / (dir * Math.max(speed, 1)), -0.94, 0.94),
  );
  p.v = next;
  const ax = (lateral - oldSide) / dt;
  const oldD = p.d;
  const inside = p.x > 2;
  p.d += roadSpeed(p, track) * dt;
  const heading = track.pose(p.d).h;
  const delta = Math.atan2(
    Math.sin(heading - prior.h),
    Math.cos(heading - prior.h),
  );
  p.x += p.v * Math.sin(p.travel - delta * 0.5) * dt;
  p.yaw = clamp(p.yaw - delta, -1.26, 1.26);
  p.travel -= delta;
  p.side = p.v * Math.sin(p.travel);
  // Damped sprung mass; vertical travel is separate from ramp flight.
  const half = c.wheelbase * 0.5,
    w = c.halfWidth * 0.84;
  const frontWidth = c.asset === "car8" ? 0 : w;
  const fl = ripple(p.d + half, p.x - frontWidth, track),
    fr = ripple(p.d + half, p.x + frontWidth, track);
  const rl = ripple(p.d - half, p.x - w, track),
    rr = ripple(p.d - half, p.x + w, track);
  const frequency = (c.tall ? 10 : 14) * Math.pow(1450 / c.mass, 0.18);
  const target = p.air ? 0 : (fl + fr + rl + rr) * 0.25;
  // A reconnect may span a multiplayer server rollout.
  p.heave ??= 0;
  p.heaveRate ??= 0;
  p.heaveRate +=
    (frequency * frequency * (target - p.heave) -
      1.36 * frequency * p.heaveRate) *
    dt;
  p.heave = clamp(p.heave + dt * p.heaveRate, -0.075, 0.052);
  const cross = p.air ? 0 : (fr + rr - fl - rl) / (4 * w);
  const slope = p.air ? 0 : (rl + rr - fl - fr) / (4 * half);
  p.rollRate +=
    (150 * (clamp(ax / c.roll, -0.15, 0.15) + cross - p.roll) -
      15 * p.rollRate) *
    dt;
  p.pitchRate +=
    (170 * (clamp(-force * 0.0016, -0.05, 0.06) + slope - p.pitch) -
      17 * p.pitchRate) *
    dt;
  p.roll = clamp(p.roll + p.rollRate * dt, -0.24, 0.24);
  p.pitch = clamp(p.pitch + p.pitchRate * dt, -0.1, 0.1);
  const section = mod(p.d, track.len);
  if (track.id === 4 && section >= 4240 && section < 4530) {
    if (inside) {
      if (p.x < 3.1) barrier(p, 3.1, 1, dt);
      if (section < 4260) p.boost = 2;
    } else if (p.x > 0.9) barrier(p, 0.9, -1, dt);
  }
  const walls = track.bounds(p.d);
  const profile =
    track.id === 8 ? surface[mod(Math.round(p.d), track.len)] : undefined;
  if (p.x < walls.left) barrier(p, walls.left, 1, dt, profile?.[19] !== 0);
  if (p.x > walls.right) barrier(p, walls.right, -1, dt, profile?.[20] !== 0);
  if (p.drifting && Math.abs(p.yaw - p.travel) > 0.045)
    p.driftMetres += Math.max(0, p.d - oldD);
  // Ramp height and ballistic flight are both relative to the deck.
  if (p.air) {
    p.vy -= 21 * dt;
    p.lift += p.vy * dt;
    if (p.lift <= 0) {
      p.heaveRate = Math.max(-1.7, p.vy * 0.14);
      p.pitchRate = clamp(-p.vy * 0.095, 0, 1.6);
      p.lift = p.vy = 0;
      p.air = false;
    }
  } else {
    const ramp = track.ramps.find(
      (a) =>
        section >= a.d &&
        section < a.d + jump.length &&
        Math.abs(a.x - p.x) < jump.halfWidth,
    );
    if (ramp) p.lift = (section - ramp.d) * jump.slope;
    else if (p.lift > 0) {
      p.vy = Math.max(0, p.v * jump.slope);
      p.air = true;
      p.jumps++;
    }
  }
}
export function pilot(p: Driver, t: Track, lane = 0): Input {
  const c = cars[p.car],
    g = grip(p, t);
  let limit = c.max / 3.6;
  for (let ahead = 0; ahead <= 360; ahead += 8) {
    const k = Math.abs(t.bend(p.d + ahead));
    limit = Math.min(
      limit,
      Math.sqrt(
        (24 * g) / (k + 0.0001) +
          Math.max(0, ahead - 18) * 1.65 * c.brake * Math.min(1, g),
      ),
    );
  }
  // Keep jumping bots within the clear landing distance after each ramp.
  if (c.max > 350)
    for (const ramp of t.ramps) {
      const ahead = gapOnTrack(ramp.d - p.d, t.len);
      if (
        ahead >= -jump.length &&
        ahead < 190 &&
        Math.abs(lane - ramp.x) < jump.halfWidth
      )
        limit = Math.min(
          limit,
          Math.sqrt(80 ** 2 + Math.max(0, ahead - 15) * c.brake),
        );
    }
  const aim = clamp((lane - p.x) * 0.055, -0.35, 0.35);
  const feed = t.bend(p.d + p.v * 0.11) * roadSpeed(p, t);
  const correction = (aim - p.yaw) * 4.8 - 0.8 * p.travel;
  return {
    turn: clamp((feed + correction) / Math.max(0.1, steeringRate(p, t))),
    gas: p.v < limit ? 1 : 0,
    brake: p.v > limit + 1 ? 0.85 : 0,
    drift: false,
  };
}
export const items = [
  "Surge",
  "Aegis",
  "Pulse",
  "Slick",
  "Repair",
  "Slingshot",
  "Lightning",
  "Vault",
  "Repulsor",
  "Black Hole",
  "Meteor Shower",
  "Drone Strike",
];
export const colors = [
  "#ffad36",
  "#48dfff",
  "#ff525e",
  "#c48aff",
  "#66ffab",
  "#fff36b",
  "#91a2ff",
  "#28f9ee",
  "#ff62c1",
  "#bf74ff",
  "#ff6325",
  "#35ffd2",
];
export const rank = (a: Driver, b: Driver) =>
  a.finish && b.finish
    ? a.finish - b.finish
    : a.finish
      ? -1
      : b.finish
        ? 1
        : b.d - a.d;
