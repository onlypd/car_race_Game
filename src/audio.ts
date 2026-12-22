import { settings as opt } from "./config";
import { Driver, items } from "./shared";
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
  master.connect(ctx.destination);
  function bus() {
    let a = ctx.createGain();
    a.connect(master);
    return a;
  }
  music = bus();
  engine = bus();
  fx = bus();
  title = add("menu", music, true);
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
  if (!race) {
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
let crash = false,
  last = new Map<string, number>();
export function sound(p: Driver, ds: Driver[], time: number, gas: number) {
  if (!running) return;
  let next = Math.ceil(-time);
  if (count === 10) play("rev", 0, 1, 0.5);
  if (next !== count && next >= 0)
    play(next ? "bong_001" : "confirmation_001", 0, next ? 1 : 1.4);
  count = next;
  let k = [1, 0.74, 0.91, 1.26][p.car >> 1],
    rpm = 0.63 + Math.abs(p.v) * 0.013 + (Math.abs(p.v) % 18) * 0.021;
  low(0.39 - gas * 0.17, k * rpm);
  high(0.065 + gas * 0.3, rpm * k * 1.42);
  skid(p.slip || p.drifting ? 0.64 : 0, 1.24, p.side / 16);
  air(p.v / 260, 0.67 + Math.abs(p.v) * 0.01, -0.35);
  if (!crash && p.hit) play("bang", p.x / 9, 1, 0.84);
  crash = !!p.hit;
  let i = 0;
  for (let q of ds) {
    let dx = (q.x - p.x) / 11,
      vol = 1 / (1 + Math.abs(q.d - p.d) * 0.075);
    if (q !== p)
      rivals[i++]?.(
        q.online ? vol * 0.17 : 0,
        0.86 + q.v * 0.014 + q.car * 0.045,
        dx,
      );
    if (q.seq && last.get(q.id) !== q.seq) {
      last.set(q.id, q.seq);
      let item = items.indexOf(q.event);
      if (/^(Hit |Pulse missed|.+ blocked)/.test(q.event)) item = 2;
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
            ][item] || "error_001",
        dx,
        1,
        vol * 0.8,
      );
    }
  }
}
