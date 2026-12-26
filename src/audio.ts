import { settings as opt } from "./config";
import type { Burst } from "./combat";
import { gear, cars, Driver, items, clamp, gapOnTrack } from "./shared";
let ctx: AudioContext,
  master: GainNode,
  music: GainNode,
  engine: GainNode,
  fx: GainNode;
const buffers = new Map<string, Promise<AudioBuffer>>();
function get(n: string) {
  if (!buffers.has(n))
    buffers.set(
      n,
      fetch("/" + n + (n === "menu" || n === "rival" ? ".mp3" : ".ogg"))
        .then((r) => r.arrayBuffer())
        .then((a) => ctx.decodeAudioData(a)),
    );
  return buffers.get(n)!;
}
function add(n: string, bus: GainNode, loop = false) {
  let src = ctx.createBufferSource(),
    gain = ctx.createGain(),
    pan = ctx.createStereoPanner();
  src.connect(gain).connect(pan).connect(bus);
  src.loop = loop;
  gain.gain.value = 0;
  get(n).then((buffer) => {
    src.buffer = buffer;
    src.start();
  });
  return (vol: number, speed = 1, x = 0, fade = 0.06) => {
    gain.gain.setTargetAtTime(vol, ctx.currentTime, fade);
    src.playbackRate.setTargetAtTime(speed, ctx.currentTime, 0.04);
    pan.pan.setTargetAtTime(
      Math.max(-1, Math.min(1, x)),
      ctx.currentTime,
      0.06,
    );
  };
}
type Voice = ReturnType<typeof add>;
let title: Voice,
  race: Voice,
  low: Voice,
  high: Voice,
  skid: Voice,
  air: Voice,
  rivals: Voice[] = [],
  running = false,
  count = 10;
export function unlock() {
  if (ctx) {
    ctx.resume();
    return;
  }
  ctx = new AudioContext();
  master = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8;
  limiter.knee.value = 6;
  limiter.ratio.value = 10;
  master.connect(limiter).connect(ctx.destination);
  function bus() {
    let a = ctx.createGain();
    a.connect(master);
    return a;
  }
  music = bus();
  engine = bus();
  fx = bus();
  title = add("overdrive", music, true);
  title(0.62);
  mix();
}
export function mix() {
  if (!ctx) return;
  for (const [bus, val] of [
    [master, opt.master],
    [music, opt.music],
    [engine, opt.engine],
    [fx, opt.effects],
  ] as const)
    bus.gain.setTargetAtTime(val, ctx.currentTime, 0.05);
}
export function play(n = "click_001", x = 0, rate = 1, vol = 0.58) {
  if (ctx) add(n, fx)(vol, rate, x, 0.002);
}
export function racing(active: boolean) {
  if (!ctx || running === active) return;
  running = active;
  last.clear();
  impacts.clear();
  lastShunt = 0;
  voiceAt = -5;
  if (!race) {
    get("pulse");
    get("strike");
    get("oye");

    get("crunch");
    race = add("rival", music, true);
    low = add("engine", engine, true);
    high = add("engine", engine, true);
    air = add("wind", fx, true);
    skid = add("skid", fx, true);
    rivals = Array.from({ length: 7 }, () => add("engine", engine, true));
  }
  title(active ? 0 : 0.62, 1, 0, 0.45);
  race(active ? 0.62 : 0, 1, 0, 0.45);
  count = 10;
  for (let voice of [low, high, air, skid, ...rivals]) voice(0);
}
export function effectsAudio(bursts: Burst[], p: Driver, length: number) {
  if (!running) return;
  for (const b of bursts) {
    const vol = 1 / (1 + Math.abs(gapOnTrack(b.d - p.d, length)) * 0.04),
      pan = (b.x - p.x) / 9;
    if (b.kind === "strike")
      play("strike", pan, 0.86 + Math.random() * 0.25, 0.78 * vol);
    if (b.kind === "fire") play("pulse", pan, 1, 0.83 * vol);
    if (b.kind === "block") play("glass_001", pan, 0.78, vol);
    if (b.kind === "hit")
      play("bang", pan, b.color === 2 ? 0.85 : 0.55, 0.75 * vol);
    if (b.kind === "slick") play("drop_001", pan, 0.72, vol);
  }
}
let impacts = new Map<string, number>(),
  last = new Map<string, number>();
let lastShunt = 0,
  voiceAt = -5;
export function sound(p: Driver, ds: Driver[], time: number, length: number) {
  if (!running) return;
  if (p.shunts > lastShunt && time - voiceAt > 3) {
    play("oye", 0, 1, 1);
    voiceAt = time;
  }
  lastShunt = p.shunts;
  let next = Math.ceil(-time);
  if (count === 10) play("rev", 0, 1, 0.5);
  if (next !== count && next >= 0)
    play(next ? "bong_001" : "confirmation_001", 0, next ? 1 : 1.4);
  count = next;
  const k = [1, 0.74, 0.91, 1.26, 1.13, 1.04][p.car >> 1],
    load = (Math.abs(p.v) * 3.6) / cars[p.car].max,
    rpm =
      0.58 +
      0.18 * p.throttle +
      Math.min(1.34, (load * 6) / (gear(p) + 0.18)) * 0.99 +
      0.25 * load;
  const gas = p.throttle;
  low(0.39 - gas * 0.17, k * rpm);
  high(0.065 + gas * 0.3, rpm * k * 1.42);
  const slip = clamp(Math.abs(p.side) / 13, 0, 1);
  skid(
    p.slip || p.drifting || p.slide
      ? 0.16 + slip * 0.56
      : p.braking && p.v > 28
        ? 0.23
        : 0,
    0.94 + slip * 0.42,
    p.side / 16,
  );
  air(Math.abs(p.v) / 260, 0.67 + Math.abs(p.v) * 0.01, -0.35);
  let i = 0;
  for (let q of ds) {
    let dx = (q.x - p.x) / 11,
      vol = 1 / (1 + Math.abs(gapOnTrack(q.d - p.d, length)) * 0.075);
    if (q.hit && impacts.get(q.id) !== q.contacts) {
      impacts.set(q.id, q.contacts);
      play(
        q.impact > 6 ? "crunch" : "bang",
        q === p ? -Math.sign(q.rollRate) * 0.5 : dx,
        1.15 - clamp(q.impact / 55, 0, 0.4),
        vol * clamp(q.impact / 14, 0.15, 0.88),
      );
    }
    if (q !== p)
      rivals[i++]?.(
        q.online ? vol * 0.17 : 0,
        0.86 + q.v * 0.014 + q.car * 0.045,
        dx,
      );
    if (q.seq && last.get(q.id) !== q.seq) {
      last.set(q.id, q.seq);
      let item = items.indexOf(q.event);
      if (
        item === 2 ||
        item === 6 ||
        /^(Electrified|Shocked|Pulse from|Hit |Blocked |.+ blocked|Slick hit)/.test(
          q.event,
        )
      )
        continue;
      if (q.event === "Slingshot fired") item = 0;
      play(
        q.event.startsWith("+")
          ? "select_001"
          : [
              "maximize_001",
              "glass_001",
              "glitch_001",
              "drop_001",
              "confirmation_001",
              "open_001",
              "strike",
              "maximize_001",
              "bang",
            ][item] || "error_001",
        dx,
        1,
        vol * 0.8,
      );
    }
  }
}
