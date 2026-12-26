export const clamp = (n: number, a = -1, b = 1) => Math.max(a, Math.min(n, b)),
  mod = (n: number, l: number) => ((n % l) + l) % l;
export const cars = [
  ["Kestrel S", 1340, 14, 276, 27, 1.03, 6, 5],
  ["Vector LX", 1130, 15, 265, 26, 1.09, 7, 6],
  ["Baron V8", 1820, 17, 292, 24, 0.89, 4, 3],
  ["Rook 440", 1740, 16, 286, 25, 0.94, 4.7, 3.3],
  ["Terra RS", 1490, 15, 260, 30, 1.22, 7.5, 7],
  ["Kodiak X", 1680, 16, 268, 29, 1.17, 6.5, 6.7],
  ["Siren GT", 1420, 16, 307, 28, 1, 5.8, 4.5],
  ["Nova R", 1280, 15, 315, 26, 0.97, 6.3, 4],
].map(([name, m, a, v, b, g, s, r], i) => ({
  name: String(name),
  mass: +m,
  acc: +a,
  max: +v,
  brake: +b,
  grip: +g,
  steer: +s,
  recovery: +r,
  type: ["Street", "Muscle", "Rally", "Super"][i >> 1],
  color: [
    "#ff5725",
    "#ffd240",
    "#de4728",
    "#4589ed",
    "#42d3ad",
    "#fe8433",
    "#a67bff",
    "#ffce33",
  ][i],
}));
export const routes = [
  "Breakwater Run",
  "Night Freight",
  "Red Mesa Relay",
  "Pinecrest Pass",
  "Metro Afterhours",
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
];
export function circuit(id: number) {
  const a = layouts[id],
    len = [5500, 5000, 7000, 6000, 6500][id];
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
  const path = Array.from({ length: len }, (_, i) => {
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
  function pose(d: number, x = 0) {
    let f = Math.floor(d),
      p = at(f),
      q = at(f + 1),
      u = d - f,
      h = angle(f) + u * Math.sin(angle(f + 1) - angle(f));
    return {
      x: p.x + (q.x - p.x) * u + x * Math.cos(h),
      z: p.z + (q.z - p.z) * u - x * Math.sin(h),
      y: p.y + (q.y - p.y) * u,
      h,
    };
  }
  const drops = Array.from({ length: Math.floor(len / 240) }, (_, i) =>
    [-4, 0, 4].map((x, j) => ({ x, d: 100 + i * 240, item: (i + j) % 6 })),
  ).flat();
  return { len, path, pose, bend, drops, id };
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
    side: 0,
    roll: 0,
    rollRate: 0,
    pitch: 0,
    pitchRate: 0,
    slide: 0,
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
    slots: [-1, -1],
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
export function kick(p: Driver, lateral: number, forward: number) {
  lateral = clamp(p.side + lateral, -28, 28) - p.side;
  forward = clamp(p.v + forward, -13, 115) - p.v;
  const strength = Math.hypot(lateral, forward);
  p.side += lateral;
  p.v += forward;
  p.hardest = Math.max(p.hardest, strength);
  const severity = clamp(strength / 17, 0, 1);
  if (strength < 1.6) return;
  p.rollRate = clamp(p.rollRate + lateral * 0.33, -5, 5);
  p.pitchRate = clamp(p.pitchRate - forward * 0.13, -1.8, 1.8);
  p.slide = Math.max(p.slide, 0.12 + 0.46 * severity);
  if (!p.hit || strength > p.impact * 1.25) {
    p.hit = 0.48;
    p.impact = strength;
    p.contacts++;
  }
}

export const gapOnTrack = (d: number, length: number) =>
  mod(d + length / 2, length) - length / 2;

// Two parallel capsules, 2 m wide by 4.25 m long. Rounded bumpers
// convert off-centre shunts into lateral impulses. Settle overlap even
// when the cars are separating, without applying a second impulse.
export function collide(a: Driver, b: Driver, length: number) {
  const dx = b.x - a.x;
  if (Math.abs(dx) >= 2) return;
  const gap = gapOnTrack(b.d - a.d, length);
  if (Math.abs(gap) >= 4.25) return;
  // A head-on pair can close just over 2 m per step. Use the
  // bumper normal if they entered the straight section in one step.
  const fast = (a.v - b.v) * Math.sign(gap) > 100 && Math.abs(gap) > 1.9;
  const dz = Math.sign(gap) * Math.max(fast ? 0.5 : 0, Math.abs(gap) - 2.25);
  const r = Math.hypot(dx, dz);
  if (r >= 2) return;
  const nx = r ? dx / r : a.id < b.id ? 1 : -1,
    nz = r ? dz / r : 0;
  const ma = cars[a.car].mass,
    mb = cars[b.car].mass,
    f = mb / (ma + mb);
  const depth = 2 - r;
  a.x = clamp(a.x - depth * nx * f, -8, 8);
  b.x = clamp(b.x + depth * nx * (1 - f), -8, 8);
  a.d -= depth * nz * f;
  b.d += depth * nz * (1 - f);
  const closing = (a.side - b.side) * nx + (a.v - b.v) * nz;
  if (closing <= 0) return;
  const impulse = closing * 1.24;
  kick(a, -nx * impulse * f, -nz * impulse * f);
  kick(b, nx * impulse * (1 - f), nz * impulse * (1 - f));
}
function barrier(p: Driver, edge: number, normal: number) {
  p.x = edge;
  const speed = -p.side * normal;
  if (speed <= 0) return;
  const loss = Math.min(0.33, 0.003 * speed + 0.015 * Math.max(0, speed - 2));
  kick(p, normal * speed * 1.36, -p.v * loss);
}

// Bound the step for both client prediction and the server simulation.
export function move(p: Driver, input: Input, track: Track, dt: number) {
  const steps = Math.ceil(dt * 60);
  for (let i = 0; i < steps; i++) integrate(p, input, track, dt / steps);
}
function integrate(p: Driver, input: Input, track: Track, dt: number) {
  const c = cars[p.car],
    k = track.bend(p.d);
  p.hit = Math.max(0, p.hit - dt);
  p.slide = Math.max(0, p.slide - dt);
  p.braking = input.brake > 0.1;
  p.drifting = input.drift && p.v > 14;
  const vmax = c.max / 3.6 + (p.boost ? 23 : p.draft > 0.1 ? 7 : 0);
  const dir = p.v < 0 ? -1 : 1;
  const resistance =
    (p.drifting ? 6 : 0) +
    (p.stun ? 26 : 0) +
    (!input.gas && !input.brake ? 4 : 0);
  const force =
    input.gas * (p.v < 0 ? c.brake : c.acc * (1 - (0.43 * p.v) / vmax)) -
    input.brake * (p.v > 0 ? c.brake : 8) +
    (p.boost ? 24 : 0) -
    dir * Math.min(resistance, Math.abs(p.v) / dt);
  p.v = clamp(p.v + dt * force, -13, Math.max(vmax, p.v - dt * 13));

  // Exponential steering response with less authority at top speed.
  const load = clamp(Math.abs(p.v) / vmax, 0, 1);
  const g = c.grip * (p.slip ? 0.42 : 1) * (track.id === 1 ? 0.93 : 1);
  const response =
    (p.drifting ? 2.9 : Math.abs(input.turn) > 0.05 ? c.steer : c.recovery) *
    (1 - 0.16 * load) *
    (1 - 0.79 * clamp(p.slide / 0.4, 0, 1)) *
    (p.slip ? 0.65 : 1);
  const target =
    input.turn *
    Math.min(16, Math.abs(p.v) * 0.63) *
    g *
    (p.drifting ? 1.55 : 1) *
    dir;
  const ax = ((target - p.side) * (1 - Math.exp(-response * dt))) / dt;
  p.side = clamp(p.side + (ax - (k * p.v * p.v * 0.58) / g) * dt, -28, 28);

  // Damped chassis springs. Positive pitch dives under braking.
  p.rollRate +=
    (150 * (clamp(ax / 650, -0.085, 0.085) - p.roll) - 15 * p.rollRate) * dt;
  p.pitchRate +=
    (170 * (clamp(-force * 0.00145, -0.05, 0.06) - p.pitch) -
      17 * p.pitchRate) *
    dt;
  p.roll = clamp(p.roll + p.rollRate * dt, -0.24, 0.24);
  p.pitch = clamp(p.pitch + p.pitchRate * dt, -0.1, 0.1);
  const inside = p.x > 2;
  p.x += p.side * dt;
  const section = mod(p.d, track.len);
  if (track.id === 4 && section >= 4240 && section < 4530) {
    if (inside) {
      if (p.x < 3.1) barrier(p, 3.1, 1);
      p.v += dt * 6;
      if (section < 4260) p.boost = 2;
    } else if (p.x > 0.9) barrier(p, 0.9, -1);
  }
  if (Math.abs(p.x) > 8) barrier(p, Math.sign(p.x) * 8, -Math.sign(p.x));
  const travel = p.v * dt * (1 - Math.min(0.23, Math.abs(p.side) * 0.006));
  p.d += travel;
  if (p.drifting && Math.abs(p.side) > 3) p.driftMetres += Math.max(0, travel);
}
export function pilot(p: Driver, t: Track, lane = 0): Input {
  const c = cars[p.car],
    k = t.bend(p.d + 10);
  let curve = 0;
  for (let offset = 0; offset <= 100; offset += 25)
    curve = Math.max(curve, Math.abs(t.bend(p.d + offset)));
  const limit = Math.min(
    c.max / 3.6,
    Math.sqrt((29 * c.grip) / (curve + 0.0001)),
  );
  return {
    turn: clamp(
      (lane - p.x) * 0.28 -
        p.side * 0.09 +
        (k * p.v ** 2 * 0.58) / (16 * c.steer * c.grip ** 2),
    ),
    gas: p.v < limit ? 1 : 0,
    brake: p.v > limit + 3 ? 0.75 : 0,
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
];
export const colors = [
  "#ffad36",
  "#48dfff",
  "#ff525e",
  "#c48aff",
  "#66ffab",
  "#fff36b",
];
export const rank = (a: Driver, b: Driver) =>
  a.finish && b.finish
    ? a.finish - b.finish
    : a.finish
      ? -1
      : b.finish
        ? 1
        : b.d - a.d;
