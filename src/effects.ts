import {
  C,
  DynamicTexture,
  M,
  Mesh,
  Scene,
  StandardMaterial,
  TransformNode,
  V,
} from "./babylon";
import { lightningTiming, Bolt, Burst, Patch, Storm } from "./combat";
import {
  cars as specs,
  clamp,
  colors,
  Driver,
  gapOnTrack,
  gear,
  Track,
} from "./shared";
import { glyphs } from "./icons";
import { settings } from "./config";

type Draw = (ctx: CanvasRenderingContext2D) => void;
const rgb = C.FromHexString;
export function effects(
  s: Scene,
  t: Track,
  roots: TransformNode[],
  xyz: (d: number, x: number, y: number) => V,
) {
  const slope = (d: number) =>
    -Math.atan2(t.pose(d + 2).y - t.pose(d - 2).y, 4);
  function lit(name: string, color: string, brightness = 1, opacity = 1) {
    const m = new StandardMaterial(name, s);
    m.disableLighting = true;
    m.emissiveColor = rgb(color).scale(brightness);
    m.alpha = opacity;
    m.backFaceCulling = false;
    return m;
  }
  function decal(name: string, draw: Draw, size = 256) {
    const tex = new DynamicTexture(name, size, s, true);
    tex.hasAlpha = true;
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    ctx.scale(size / 256, size / 256);
    draw(ctx);
    tex.update();
    const m = lit(name, "#000000");
    m.emissiveTexture = m.opacityTexture = tex;
    return m;
  }
  function plane(
    name: string,
    w: number,
    h: number,
    m: StandardMaterial,
    parent?: TransformNode,
  ) {
    const a = M.CreatePlane(name, { width: w, height: h }, s);
    a.material = m;
    if (parent) a.parent = parent;
    return a;
  }
  function halo(color: string) {
    return decal(
      "pool",
      (c) => {
        const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
        g.addColorStop(0, color);
        g.addColorStop(0.48, color + "88");
        g.addColorStop(1, color + "00");
        c.fillStyle = g;
        c.fillRect(0, 0, 256, 256);
      },
      64,
    );
  }
  const signs = colors.map((color, i) => {
    const m = decal("beacon", (c) => {
      c.translate(128, 128);
      for (const [radius, fill] of [
        [114, color],
        [103, "#0a0d20"],
        [94, color + "35"],
      ] as const) {
        c.beginPath();
        for (let j = 0; j < 6; j++)
          c.lineTo(
            Math.sin((j * Math.PI) / 3) * radius,
            Math.cos((j * Math.PI) / 3) * radius,
          );
        c.closePath();
        c.fillStyle = fill;
        c.shadowColor = color;
        c.shadowBlur = radius === 114 ? 16 : 0;
        c.fill();
      }
      c.translate(-88, -88);
      c.scale(1.76, 1.76);
      c.fillStyle = color;
      c.shadowBlur = 9;
      c.fill(new Path2D(glyphs[i]), "evenodd");
    });
    const pad = decal(
      "pad",
      (c) => {
        const g = c.createRadialGradient(128, 128, 0, 128, 128, 120);
        g.addColorStop(0, color + "99");
        g.addColorStop(1, color + "00");
        c.fillStyle = g;
        c.fillRect(0, 0, 256, 256);
        c.strokeStyle = color;
        c.lineWidth = 9;
        c.setLineDash([50, 16]);
        c.beginPath();
        c.arc(128, 128, 106, 0, Math.PI * 2);
        c.stroke();
      },
      128,
    );
    return { m, pad, solid: lit("energy", color, 1.18) };
  });
  // Only the two nearest rows in each direction need a mesh.
  const pickups = Array.from({ length: 12 }, () => {
    const token = plane("pickup", 2.85, 2.85, signs[0].m);
    token.billboardMode = Mesh.BILLBOARDMODE_ALL;
    const pad = plane("pad", 3.35, 3.35, signs[0].pad);
    return { token, pad };
  });
  const shield = decal("field", (c) => {
    c.fillStyle = "#22cfff25";
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = "#6eefff99";
    c.lineWidth = 2;
    for (let i = 0; i <= 8; i++)
      for (let j = -1; j <= 8; j++) {
        c.beginPath();
        for (let k = 0; k < 6; k++)
          c.lineTo(
            i * 32 + 21.33 * Math.cos((k * Math.PI) / 3),
            j * 32 + (i % 2) * 16 + 18.5 * Math.sin((k * Math.PI) / 3),
          );
        c.closePath();
        c.stroke();
      }
  });
  const night = t.id === 1 || t.id === 4;
  // Soft projected pools are cheaper than a real shadow-casting light
  // for every lamp. Place the nearby ones on the local road gradient.
  const lamp = halo("#8ccaff");
  lamp.alpha = 0.26;
  lamp.alphaMode = 1;
  const reflections = night
    ? Array.from({ length: 16 }, () => plane("reflection", 6, 17, lamp))
    : [];
  const headlight = halo("#fff4cd");
  headlight.alpha = 0.32;
  headlight.alphaMode = 1;
  const cones = night
    ? [-1, 1].map(() => plane("headlight", 5, 16, headlight))
    : [];
  const shadow = halo("#050419"),
    stop = halo("#ff260c");
  const white = lit("core", "#fffad8", 2);
  const flame = lit("boost", "#ff7214", 1.1, 0.76);
  const soot = halo("#54505a");
  soot.alpha = 0.8;
  const cars = roots.map((root, i) => {
    const field = M.CreateSphere("shield", { diameter: 4.9, segments: 24 }, s);
    field.parent = root;
    field.material = shield;
    field.scaling.set(0.7, 0.59, 1.06);
    field.position.y = 0.68;
    const shade = plane("contact", 3.45, 6.4, shadow, root);
    shade.rotation.x = Math.PI / 2;
    shade.position.y = 0.058;
    const brake = plane("brake glow", 3, 2.9, stop, root);
    brake.rotation.x = Math.PI / 2;
    brake.position.set(0, 0.064, -2.11);
    const aura = plane("repair", 4.8, 5.7, signs[4].pad, root);
    aura.rotation.x = Math.PI / 2;
    const jets = [-1, 1].map((h) => {
      const jet = M.CreateCylinder(
        "jet",
        {
          diameterTop: 0.015,
          diameterBottom: 0.37,
          height: 1,
          tessellation: 8,
        },
        s,
      );
      jet.parent = root;
      jet.rotation.x = -Math.PI / 2;
      jet.position.set(0.64 * h, 0.37, -2.3);
      const core = jet.clone("hot core", jet);
      core.position.set(0, -0.16, 0);
      core.rotation.setAll(0);
      core.scaling.set(0.57, 0.66, 0.57);
      core.material = white;
      return jet;
    });
    return {
      field,
      exhaust: Array.from({ length: 4 }, () => {
        const plume = plane("engine smoke", 1, 1, soot);
        plume.billboardMode = Mesh.BILLBOARDMODE_ALL;
        return plume;
      }),
      wrecked: false,
      shade,
      brake,
      aura,
      jets,
      contacts: 0,
      lastD: NaN,
      lastX: 0,
      lastYaw: 0,
    };
  });
  // Reuse a small pool of soft, camera-facing tyre smoke. Marks and
  // smoke originate at the rotated axle rather than the lane centre.
  const haze = halo(t.id === 6 ? "#cfebff" : "#c6c5c2");
  haze.alpha = 0.48;
  const smoke = Array.from({ length: 12 }, () => {
    const m = plane("tyre smoke", 1, 1, haze);
    m.billboardMode = Mesh.BILLBOARDMODE_ALL;
    m.layerMask = 1;
    return { m, life: 0, drift: V.Zero() };
  });
  let puff = 0,
    smokeAt = 0;
  const inventory = [-1, 0, 1].map((i) => {
    const icon = plane("equipped", 0.49, 0.49, signs[0].m);
    icon.layerMask = 1;
    icon.billboardMode = Mesh.BILLBOARDMODE_ALL;
    return icon;
  });
  const oilMat = decal("slick", (c) => {
    const g = c.createRadialGradient(128, 128, 10, 128, 128, 120);
    for (const [index, color] of [
      "#311456",
      "#130f2e",
      "#58177b",
      "#b676ff",
      "#781bca00",
    ].entries())
      g.addColorStop(index / 4, color);
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = "#da9bff";
    c.lineWidth = 6;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(128, 128, 36 + i * 16, i, i + 3.3);
      c.stroke();
    }
  });
  const oil: { orb: Mesh; pool: Mesh }[] = [];
  const shots: { head: Mesh; tail: Mesh }[] = [];
  const crimson = decal("crimson pulse", (c) => {
    const glow = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [stop, color] of [
      [0, "#fff1ed"],
      [0.19, "#ff4664"],
      [0.42, "#a1002c"],
      [0.68, "#ee003b"],
      [0.74, "#ffb8bb"],
      [0.78, "#ff0038"],
      [1, "#d1003000"],
    ] as const)
      glow.addColorStop(stop, color);
    c.fillStyle = glow;
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = "#fff2e4";
    c.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(128, 128, 78, i * 2.094, i * 2.094 + 1.25);
      c.stroke();
    }
  });
  function projectile() {
    const head = plane("pulse orb", 3.25, 3.25, crimson);
    head.billboardMode = Mesh.BILLBOARDMODE_ALL;
    const tail = M.CreateCylinder(
      "tail",
      { height: 9, diameterTop: 0.45, diameterBottom: 0.02, tessellation: 6 },
      s,
    );
    tail.material = signs[2].solid;
    return { head, tail };
  }
  // Sparks, scattered panels, tyre tracks and shockwaves share one dynamic mesh.
  const capacity = 1200;
  const positions = new Float32Array(capacity * 12),
    tints = new Float32Array(capacity * 16);
  const stream = new Mesh("debris", s);
  stream.alwaysSelectAsActiveMesh = true;
  stream.hasVertexAlpha = true;
  stream.setVerticesData("position", positions, true);
  stream.setVerticesData("color", tints, true);
  const indices = [];
  for (let n = 0; n < 4 * capacity; n += 4)
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  stream.setIndices(indices);
  const surface = lit("sparks", "#ffffff");
  surface.diffuseColor = C.White();
  surface.specularColor = C.Black();
  stream.material = surface;
  let count = 0;
  function quad(a: V, b: V, c: V, d: V, color: C, alpha: number) {
    if (count >= capacity) return;
    const k = count++ * 4;
    a.toArray(positions, k * 3);
    b.toArray(positions, k * 3 + 3);
    c.toArray(positions, k * 3 + 6);
    d.toArray(positions, k * 3 + 9);
    for (let i = k * 4; i < (k + 4) * 4; i += 4) {
      tints[i] = color.r;
      tints[i + 1] = color.g;
      tints[i + 2] = color.b;
      tints[i + 3] = alpha;
    }
  }
  const sparks = Array.from({ length: 240 }, () => ({
    pos: V.Zero(),
    v: V.Zero(),
    life: 0,
    color: C.White(),
    size: 0,
  }));
  const rings = Array.from({ length: 12 }, () => ({
    pos: V.Zero(),
    life: 0,
    color: C.White(),
  }));
  const marks = Array.from({ length: 160 }, () => ({
    points: [V.Zero(), V.Zero(), V.Zero(), V.Zero()] as [V, V, V, V],
    life: 0,
  }));
  let sparkId = 0,
    ringId = 0,
    markId = 0;
  const ink = rgb("#090618"),
    gold = rgb("#ffac38").scale(2),
    hot = C.White().scale(2.5);
  function spray(d: number, x: number, col: C, n: number) {
    if (!settings.particles) return;
    for (let j = 0; j < n; j++) {
      const a = sparks[sparkId++ % sparks.length];
      a.pos.copyFrom(xyz(d, x, 0.4));
      a.v.set(
        Math.random() * 20 - 10,
        1 + Math.random() * 9,
        Math.random() * 20 - 10,
      );
      a.color = j % 6 === 0 ? ink : j % 3 ? col : hot;
      a.life = 0.24 + Math.random() * 0.46;
      a.size = j % 6 === 0 ? 0.12 : 0.035;
    }
  }
  const fields: Mesh[] = [];
  const clouds = decal("electric field", (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 125);
    g.addColorStop(0, "#ecfaffde");
    g.addColorStop(0.4, "#5061ff9e");
    g.addColorStop(0.92, "#353dbbae");
    g.addColorStop(1, "#bdfaff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = "#a2edff";
    c.shadowBlur = 6;
    c.shadowColor = "#77e6ff";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(128, 128, 118, 0, Math.PI * 2);
    c.stroke();
    c.translate(128, 128);
    for (let i = 0; i < 10; i++) {
      c.rotate(Math.PI / 5);
      c.beginPath();
      c.moveTo(4, 0);
      c.lineTo(37, 9);
      c.lineTo(46, -12);
      c.lineTo(72, 6);
      c.lineTo(91, -7);
      c.lineTo(118, 13);
      c.stroke();
    }
  });
  function lightning(
    storms: Storm[],
    near: (d: number) => number,
    now: number,
  ) {
    const blue = rgb("#5179ff"),
      white = rgb("#ecffff");
    while (fields.length < storms.length)
      fields.push(plane("shock zone", 7.3, 7.3, clouds));
    fields.forEach((field, i) => {
      const storm = storms[i];
      field.setEnabled(!!storm && near(storm.d) < lightningTiming.range + 100);
      if (!field.isEnabled()) return;
      const { d, x, age, strikes } = storm;
      field.position = xyz(d, x, 0.11);
      field.rotation.set(Math.PI / 2 + slope(d), t.pose(d).h, now * 0.81);
      field.scaling.setAll(
        strikes < lightningTiming.count ? 0.69 + 0.12 * Math.sin(now * 20) : 1,
      );
      if (!strikes) return;
      // Forked lightning runs from the road to the clouds in world space.
      const h = t.pose(d).h;
      const right = new V(Math.cos(h), 0, -Math.sin(h));
      function segment(a: V, b: V, width: number, color: C, alpha: number) {
        const w = right.scale(width);
        quad(a.add(w), a.subtract(w), b.subtract(w), b.add(w), color, alpha);
      }
      // Each strike leaves a distinct conducting path until the field expires.
      for (let strike = 1; strike <= strikes; strike++) {
        const fresh = age - (strike - 1) * lightningTiming.interval < 0.19;
        const strength = fresh ? 1.5 : 0.84 + 0.12 * Math.sin(now * 7 + strike);
        let a = xyz(d, x + (strike - 2) * 1.7, 0.12);
        for (let j = 1; j <= 16; j++) {
          const jitter =
            Math.sin(13 * j + strike * 5 + Math.floor(now * 9)) * 0.85;
          const b = xyz(
            d + Math.sin(j),
            x + jitter + (strike - 2) * (1.7 + j * 0.22),
            j * 1.8,
          );
          segment(a, b, 0.39 * strength, blue, 0.6);
          segment(a, b, 0.14 * strength, white, 1);
          if (j % 4 === 0) {
            const fork = b.add(right.scale(jitter * 2 + 1));
            fork.y -= 1;
            segment(b, fork, 0.063, white, 0.9);
          }
          a = b;
        }
      }
    });
  }
  function particles(dt: number) {
    for (const a of rings) {
      if (a.life <= 0 || (a.life -= dt) <= 0) continue;
      const r =
        0.4 +
        (1 - a.life / 0.42) *
          (a.color === signs[8].solid.emissiveColor ? 22 : 4.3);
      const pt = (i: number, r: number) =>
        a.pos.add(
          new V(
            Math.cos((i * Math.PI) / 12) * r,
            0,
            Math.sin((i * Math.PI) / 12) * r,
          ),
        );
      for (let j = 0; j < 24; j++)
        quad(
          pt(j, r),
          pt(j + 1, r),
          pt(j + 1, r + 0.19),
          pt(j, r + 0.19),
          a.color,
          a.life * 2,
        );
    }
    if (settings.particles) {
      for (const a of sparks) {
        if (a.life <= 0) continue;
        a.life -= dt;
        a.v.y -= 23 * dt;
        const p = a.pos;
        p.addInPlace(a.v.scale(dt));
        const w = new V(a.size, a.size * Math.sin(a.life * 27), 0);
        const end = p.subtract(a.v.scale(a.size > 0.1 ? 0.025 : 0.077));
        quad(
          p.add(w),
          p.subtract(w),
          end.subtract(w),
          end.add(w),
          a.color,
          clamp(a.life * 4, 0, 1),
        );
      }
      for (const a of marks)
        if (a.life > 0) {
          a.life -= dt;
          quad(...a.points, ink, clamp(a.life * 0.4, 0, 0.69));
        }
    }
    stream.setEnabled(count > 0);
    if (count) {
      stream.updateVerticesData("position", positions);
      stream.updateVerticesData("color", tints);
      stream.subMeshes[0].indexCount = count * 6;
      stream.subMeshes[0].refreshBoundingInfo();
    }
  }
  const lastGear = new Map<string, number>();
  const black = lit("singularity", "#07011a");

  function marker() {
    const root = new TransformNode("hazard", s);
    const ring = M.CreateTorus(
      "strike radius",
      { diameter: 2, thickness: 0.045, tessellation: 48 },
      s,
    );
    ring.parent = root;
    const core = M.CreateSphere("core", { diameter: 2, segments: 10 }, s);
    core.parent = root;
    const disks = Array.from({ length: 4 }, () => {
      const m = M.CreateTorus(
        "orbit",
        { diameter: 2, thickness: 0.1, tessellation: 28 },
        s,
      );
      m.parent = core;
      return m;
    });
    return Object.assign(root, { ring, core, disks });
  }
  const markers: ReturnType<typeof marker>[] = [];
  return (
    state: {
      drivers: Driver[];
      drops: number[];
      patches: Patch[];
      bolts?: Bolt[];
      storms?: Storm[];
      hazards?: import("./combat").Hazard[];
      bursts?: Burst[];
    },
    me: Driver,
    dt: number,
    age: number,
  ) => {
    const now = performance.now() * 0.001;
    if (!settings.particles) {
      for (const a of marks) a.life = 0;
      for (const a of sparks) a.life = 0;
    }
    const near = (d: number) => Math.abs(gapOnTrack(d - me.d, t.len));
    count = 0;
    let active = 0;
    for (const a of state.hazards || []) {
      if (near(a.d) > 260) continue;
      const node = markers[active] ?? (markers[active] = marker());
      active++;
      node.setEnabled(true);
      node.position = xyz(a.d, a.x, 0.14);
      node.rotation.set(slope(a.d), t.pose(a.d).h, 0);
      const { core, ring, disks } = node,
        hole = a.kind === 9,
        drone = a.kind === 11,
        remaining = a.delay - a.age;
      const light = signs[a.kind].solid;
      ring.material = light;
      ring.scaling.setAll(
        (hole ? 5 : drone ? 4 : 5.5) * (1 + 0.04 * Math.sin(now * 16)),
      );
      core.material = hole || drone ? black : light;
      core.position.y = hole
        ? 2
        : drone
          ? Math.max(0.5, Math.min(5, remaining * 18))
          : 1 + 32 * Math.max(0, remaining) ** 2;
      core.rotation.y = now * (drone ? 2 : 6);
      core.scaling.setAll(hole ? 1.65 : drone ? 0.85 : 1.3);
      core.scaling.y *= drone ? 0.45 : 1;
      disks.forEach((m, i) => {
        m.material = light;
        const x = i % 2 ? 1 : -1,
          z = i < 2 ? 1 : -1;
        m.position.set(
          drone ? x : 0,
          drone ? 0 : hole ? 0 : i * 0.9,
          drone ? z : 0,
        );
        m.scaling.setAll(drone ? 0.66 : hole ? 1.3 + i * 0.42 : 1 - i * 0.22);
        m.rotation.set(hole ? x * 0.36 : 0, now * 4, hole ? z * 0.27 : 0);
      });
    }
    for (let i = active; i < markers.length; i++) markers[i].setEnabled(false);
    lightning(state.storms || [], near, now);
    reflections.forEach((m, i) => {
      m.setEnabled(settings.reflections);
      const d =
        12 + 34 * (Math.floor(((me.d % t.len) - 12) / 34) + (i >> 1) - 2);
      const side = i % 2 ? 1 : -1;
      m.position = xyz(d, side * 6.5, 0.054);
      m.rotation.set(Math.PI / 2 + slope(d), t.pose(d).h, 0);
    });
    cones.forEach((m, i) => {
      const d = me.d + 8;
      m.position = xyz(d, me.x + (i ? 1 : -1) * 1.15 + me.side * 0.1, 0.072);
      m.rotation.set(Math.PI / 2 + slope(d), t.pose(d).h + me.side * 0.014, 0);
    });
    let used = 0;
    t.drops.forEach(({ d, x, item }, i) => {
      if (state.drops[i] || near(d) > 285 || used === pickups.length) return;
      const { token, pad } = pickups[used++];
      token.setEnabled(true);
      pad.setEnabled(true);
      token.material = signs[item].m;
      pad.material = signs[item].pad;
      token.position = xyz(d, x, 1.75 + 0.14 * Math.sin(now * 4 + i));
      pad.position = xyz(d, x, 0.085);
      pad.rotation.set(Math.PI / 2 + slope(d), t.pose(d).h, now * 1.4);
    });
    for (; used < pickups.length; used++) {
      pickups[used].token.setEnabled(false);
      pickups[used].pad.setEnabled(false);
    }
    state.drivers.forEach((p, i) => {
      const a = cars[i];
      a.exhaust.forEach((m, j) => {
        const visible = roots[i].isEnabled() && p.hp < 55 && near(p.d) < 90;
        m.setEnabled(visible);
        if (!visible) return;
        const u = (now * (p.wreck ? 1.45 : 1.1) + j * 0.25) % 1;
        m.position = xyz(
          p.d + 1.25 - u * Math.min(4, p.v * 0.12),
          p.x + 0.42 * Math.sin(now * 3 + j) * u,
          p.lift + 0.95 + u * (p.wreck ? 3.8 : 2),
        );
        m.scaling.setAll((0.6 + u * 1.9) * (p.wreck ? 1.6 : 1));
        m.visibility = (1 - u) * Math.min(1, (65 - p.hp) / 35);
      });
      if (p.wreck && !a.wrecked && roots[i].isEnabled())
        spray(p.d, p.x, gold, 70);
      a.wrecked = !!p.wreck;
      if (!roots[i].isEnabled()) {
        a.lastD = NaN;
        return;
      }
      if (p.id === me.id)
        inventory.forEach((icon, k) => {
          const n = p.slots[k] ?? -1;
          icon.setEnabled(n >= 0);
          if (n < 0) return;
          icon.material = signs[n].m;
          const h = t.pose(p.d).h + p.yaw;
          const x = (k - 1) * 0.61;
          icon.position = roots[i].position.add(
            new V(
              x * Math.cos(h) - 2.54 * Math.sin(h),
              1.09 + 0.045 * Math.sin(now * 4 + k),
              -x * Math.sin(h) - 2.54 * Math.cos(h),
            ),
          );
        });
      a.shade.setEnabled(settings.shadows);
      a.shade.position.y = 0.058 - p.lift;
      a.shade.scaling.setAll(1 / (1 + p.lift * 0.19));
      a.brake.setEnabled(p.braking && !p.lift);
      a.field.setEnabled(p.shield > 0);
      a.field.rotation.y = now * 0.59;
      const pulse = 1 + 0.035 * Math.sin(now * (p.shield < 1 ? 17 : 5));
      a.field.scaling.set(
        0.69 * pulse,
        0.565 * pulse,
        ((specs[p.car].halfLength + 0.57) / 2.45) * pulse,
      );
      a.aura.setEnabled(!!(p.heal || p.charge));
      a.aura.material = signs[p.heal ? 4 : 5].pad;
      a.aura.position.y = p.heal ? 0.12 + 1.6 * (1 - p.heal) : 0.11;
      a.aura.rotation.z = now * 3;
      const gearNow = gear(p);
      if (gearNow > (lastGear.get(p.id) ?? gearNow) && p.throttle > 0.6)
        lastGear.set(p.id + "flash", now + 0.115);
      lastGear.set(p.id, gearNow);
      const flash = (lastGear.get(p.id + "flash") || 0) > now;
      for (const jet of a.jets) {
        jet.setEnabled(p.boost > 0 || flash);
        if (p.boost || flash) {
          jet.material = p.tow ? signs[5].solid : flame;
          jet.scaling.y =
            (flash && !p.boost ? 0.7 : 1.62) +
            0.33 * Math.sin(46 * now) +
            0.24 * Math.sin(21 * now);
          jet.position.z = -specs[p.car].halfLength + 0.12 - jet.scaling.y / 2;
        }
      }
      if (a.contacts !== p.contacts && p.hit)
        spray(
          p.d,
          p.x - Math.sign(p.rollRate) * 0.92,
          gold,
          Math.round(clamp(p.impact * 2, 5, 35)),
        );
      a.contacts = p.contacts;
      if (p.tow || (p.charge && p.draft > 0.05)) {
        for (let j = 0; j < 4; j++) {
          const d = p.d + 1 + ((((j * 3.5 - now * 19) % 14) + 14) % 14);
          const color = signs[5].solid.emissiveColor;
          for (let side of [-1, 1]) {
            const x = p.x + 1.35 * side;
            quad(
              xyz(d, x, 0.16),
              xyz(d + 0.55, x, 0.16),
              xyz(d + 1.74, p.x, 0.16),
              xyz(d + 1.19, p.x, 0.16),
              color,
              p.tow ? 0.92 : 0.6,
            );
          }
        }
      }
      if (
        settings.particles &&
        !p.lift &&
        (p.drifting || p.slip || p.slide || p.braking) &&
        Math.abs(p.v) > 7 &&
        Math.abs(p.d - a.lastD) < 9
      ) {
        const axle = specs[p.car].wheelbase * 0.52;
        const tyre = (d: number, x: number, yaw: number, side: number) => {
          const u = Math.cos(yaw),
            v = Math.sin(yaw);
          return xyz(d - axle * u - side * v, x + side * u - axle * v, 0.069);
        };
        const smoking =
          p.id === me.id &&
          now > smokeAt &&
          (p.slip ||
            p.slide ||
            (p.drifting && Math.abs(p.yaw - p.travel) > 0.065));
        if (smoking) smokeAt = now + 0.069;
        for (const h of [-0.8, 0.8]) {
          const mark = marks[markId++ % marks.length];
          mark.points = [
            tyre(p.d, p.x, p.yaw, h - 0.105),
            tyre(p.d, p.x, p.yaw, h + 0.105),
            tyre(a.lastD, a.lastX, a.lastYaw, h + 0.105),
            tyre(a.lastD, a.lastX, a.lastYaw, h - 0.105),
          ];
          if (smoking) {
            const f = smoke[puff++ % smoke.length],
              angle = t.pose(p.d).h + p.yaw;
            f.life = 0.56;
            f.m.position.copyFrom(mark.points[0]);
            f.drift.set(
              h * 2 * Math.cos(angle),
              1.42,
              -h * 2 * Math.sin(angle),
            );
          }
          mark.life = 2.5;
        }
      }
      a.lastD = p.d;
      a.lastX = p.x;
      a.lastYaw = p.yaw;
    });
    for (const f of smoke) {
      if (!settings.particles) f.life = 0;
      f.life = Math.max(0, f.life - dt);
      f.m.setEnabled(f.life > 0);
      if (!f.life) continue;
      f.m.position.addInPlace(f.drift.scale(dt));
      f.m.scaling.setAll(0.36 + (0.56 - f.life) * 3.35);
      f.m.visibility = f.life * 1.6;
    }
    const bolts = state.bolts || [];
    while (shots.length < bolts.length) shots.push(projectile());
    shots.forEach(({ head, tail }, i) => {
      const b = bolts[i],
        visible = !!b && near(b.d) < 200;
      head.setEnabled(visible);
      tail.setEnabled(visible);
      if (!visible) return;
      const d = b.d + b.speed * Math.min(age, b.ttl),
        x = b.x + b.side * age;
      head.position = xyz(d, x, 1.32);
      const tint = signs[2].solid.emissiveColor;
      let left = xyz(d, x - 0.2, 1),
        right = xyz(d, x + 0.2, 1);
      for (let j = 1; j <= 24; j++) {
        const u = j / 24,
          z = d - j * b.direction;
        const lane =
          x -
          (j * b.side) / Math.abs(b.speed) +
          Math.sin(j * 0.54 - now * 18) * Math.min(1, j * 0.14);
        const width = 0.21 * (1 - u),
          y = 1 + 0.2 * Math.sin(j * 0.65 - now * 13);
        const l = xyz(z, lane - width, y),
          r = xyz(z, lane + width, y);
        quad(left, right, r, l, tint, 1 - u);
        left = l;
        right = r;
      }
      head.rotation.z = now * 5;
      head.scaling.setAll(1 + 0.06 * Math.sin(now * 14));
      tail.position = xyz(
        d - 4.5 * b.direction,
        x - (4.5 * b.side) / Math.abs(b.speed),
        1,
      );
      tail.rotation.set(
        Math.PI / 2 + slope(d),
        t.pose(d).h + Math.atan2(b.side, b.speed),
        0,
      );
    });
    while (oil.length < state.patches.length) {
      const orb = M.CreatePolyhedron("pod", { type: 2, size: 0.68 }, s);
      orb.material = signs[3].solid;
      oil.push({ orb, pool: plane("oil", 5.9, 6.6, oilMat) });
    }
    oil.forEach(({ orb, pool }, i) => {
      const a = state.patches[i],
        visible = !!a && near(a.d) < 200;
      orb.setEnabled(visible && !!a.flight);
      pool.setEnabled(visible && !a.flight);
      if (!visible) return;
      if (a.flight) {
        const u = clamp(1 - (a.flight - age) / 0.32, 0, 1);
        orb.position = xyz(
          a.d + Math.min(a.flight, age) * a.speed,
          a.x,
          0.35 + 0.66 * (1 - u) + 6 * u * (1 - u),
        );
        orb.rotation.set(now * 8, now * 15, 0);
      } else {
        pool.position = xyz(a.d, a.x, 0.08);
        pool.rotation.set(Math.PI / 2 + slope(a.d), t.pose(a.d).h, now * 0.65);
        pool.scaling.setAll(Math.min(1, a.ttl * 2));
      }
    });
    for (const b of state.bursts || []) {
      if (near(b.d) > 130) continue;
      const color = signs[b.color].solid.emissiveColor;
      const ring = rings[ringId++ % rings.length];
      ring.pos = xyz(b.d, b.x, 0.38);
      ring.life = 0.42;
      ring.color = color;
      spray(
        b.d,
        b.x,
        color,
        b.kind === "hit" ? 42 : b.kind === "block" ? 30 : 12,
      );
    }
    particles(dt);
  };
}
