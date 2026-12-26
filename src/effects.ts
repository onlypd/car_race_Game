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
import { Bolt, Burst, Patch } from "./combat";
import { clamp, colors, Driver, gapOnTrack, Track } from "./shared";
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
  const cars = roots.map((root, i) => {
    const field = M.CreateSphere("shield", { diameter: 4.9, segments: 12 }, s);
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
      shade,
      brake,
      aura,
      jets,
      contacts: 0,
      lastD: NaN,
      lastX: 0,
    };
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
  function projectile() {
    const head = M.CreatePolyhedron("bolt", { type: 1, size: 0.47 }, s);
    head.material = white;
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
  function particles(dt: number) {
    count = 0;
    for (const a of rings) {
      if (a.life <= 0 || (a.life -= dt) <= 0) continue;
      const r = 0.4 + (1 - a.life / 0.42) * 4.3;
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
  return (
    state: {
      drivers: Driver[];
      drops: number[];
      patches: Patch[];
      bolts?: Bolt[];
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
      if (!roots[i].isEnabled()) {
        a.lastD = NaN;
        return;
      }
      a.shade.setEnabled(settings.shadows);
      a.brake.setEnabled(p.braking);
      a.field.setEnabled(p.shield > 0);
      a.field.rotation.y = now * 1.9;
      a.aura.setEnabled(!!(p.heal || p.charge));
      a.aura.material = signs[p.heal ? 4 : 5].pad;
      a.aura.position.y = p.heal ? 0.12 + 1.6 * (1 - p.heal) : 0.11;
      a.aura.rotation.z = now * 3;
      for (const jet of a.jets) {
        jet.setEnabled(p.boost > 0);
        if (p.boost) {
          jet.material = p.tow ? signs[5].solid : flame;
          jet.scaling.y =
            1.24 + 0.33 * Math.sin(46 * now) + 0.24 * Math.sin(21 * now);
          jet.position.z = -1.99 - jet.scaling.y / 2;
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
      if (
        settings.particles &&
        (p.drifting || p.slip || p.slide || p.braking) &&
        Math.abs(p.v) > 7 &&
        Math.abs(p.d - a.lastD) < 9
      ) {
        for (const h of [-0.8, 0.8]) {
          const mark = marks[markId++ % marks.length];
          mark.points = [
            xyz(p.d - 1.45, p.x + h - 0.105, 0.069),
            xyz(p.d - 1.45, p.x + h + 0.105, 0.069),
            xyz(a.lastD - 1.45, a.lastX + h + 0.105, 0.069),
            xyz(a.lastD - 1.45, a.lastX + h - 0.105, 0.069),
          ];
          mark.life = 2.5;
        }
      }
      a.lastD = p.d;
      a.lastX = p.x;
    });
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
      head.position = xyz(d, x, 1);
      head.rotation.y = now * 23;
      tail.position = xyz(d - 4.5, x, 1);
      tail.rotation.set(Math.PI / 2 + slope(d), t.pose(d).h, 0);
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
