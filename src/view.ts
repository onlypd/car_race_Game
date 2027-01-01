import plans from "./circuits.json";
import { arenaMaps, arenaD, clash, tunnel } from "./setpieces";
import { conditions, tunnels } from "./conditions";
import { grading } from "./grade";
import { atmosphere, raceParticles } from "./atmosphere";
import { aeroKit } from "./aero";
import { climate, cascadeSites } from "./climate";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import { roadside, wildlife, rickshawBadge, jumps } from "./scenery";
import { Viewport } from "@babylonjs/core/Maths/math.viewport";
import { effects } from "./effects";
import { SubMesh } from "@babylonjs/core/Meshes/subMesh";
import { GlowLayer } from "@babylonjs/core/Layers/glowLayer";

import { settings as opt } from "./config";
import {
  Engine,
  Scene,
  FreeCamera,
  V,
  C,
  Color4,
  StandardMaterial,
  PBRMaterial,
  Texture,
  M,
  Mesh,
  VertexData,
  HemisphericLight,
  DirectionalLight,
  TransformNode,
  ImportMeshAsync,
  Quaternion,
  Matrix,
  DynamicTexture,
} from "./babylon";
import { surfaceMaps } from "./relief";
import { ripple, jump, Track, cars, gapOnTrack, Driver, clamp } from "./shared";
const col = (s: string) => C.FromHexString(s);
let engine: Engine;
export async function view(t: Track, drivers: Driver[], id: string) {
  const canvas = document.querySelector("canvas")!;
  if (!engine) {
    engine = new Engine(canvas, opt.preset >= 2);
    onresize = () => engine.resize();
  }
  const s = new Scene(engine),
    cam = new FreeCamera("eye", V.Zero(), s);
  s.skipPointerMovePicking = true;
  s.skipPointerDownPicking = true;
  s.skipPointerUpPicking = true;
  cam.minZ = 0.32;
  cam.maxZ = 2800;
  cam.fov = 0.87;
  const mirror = new FreeCamera("rear", V.Zero(), s);
  cam.layerMask = 1;
  mirror.layerMask = 2;
  mirror.minZ = 0.28;
  mirror.maxZ = 1800;
  mirror.fov = 0.43;
  mirror.viewport = new Viewport(0.34, 0.86, 0.32, 0.12);
  const ice = t.id === 6,
    fire = t.id === 7;
  const sky = new Texture(
    "/sky" + (t.id === 5 || t.id === 8 ? 0 : t.id) + ".webp",
    s,
    false,
    false,
  );
  const env = sky.clone()!;
  env.coordinatesMode = Texture.FIXED_EQUIRECTANGULAR_MODE;
  s.environmentTexture = env;
  const dome = M.CreateSphere(
    "sky",
    { diameter: 2200, sideOrientation: Mesh.BACKSIDE, segments: 32 },
    s,
  );
  dome.infiniteDistance = true;
  dome.applyFog = false;
  function mat(color: string, em = 0) {
    let a = new StandardMaterial(color, s);
    a.diffuseColor = col(color);
    a.specularColor = C.Black();
    a.emissiveColor = col(color).scale(em);
    a.backFaceCulling = false;
    return a;
  }
  let skyM = mat("#000000");
  skyM.emissiveTexture = sky;
  skyM.disableLighting = true;
  dome.material = skyM;
  let hemi = new HemisphericLight("ambient", V.Up(), s);
  hemi.intensity = 0.94;
  hemi.groundColor = col("#88819a");
  let sun = new DirectionalLight("sun", new V(-0.5, -0.6, 0.7), s);
  sun.intensity = 1.65;
  sun.diffuse = col("#ffdfc1");
  s.fogMode = Scene.FOGMODE_LINEAR;
  s.fogStart = 110;
  s.fogEnd = 600;
  s.fogColor = col("#efd1be");
  function xyz(d: number, x = 0, y = 0) {
    let p = t.pose(d, x);
    return new V(p.x, p.y + y, p.z);
  }
  let dent: ((d: number, x: number) => void) | undefined;
  function strip(
    a: number,
    b: number,
    h: number,
    j: number,
    m: StandardMaterial,
    step = 4,
    gap = 0,
    start = 0,
    end = t.len,
  ) {
    const positions: number[] = [],
      indices: number[] = [],
      uvs: number[] = [];
    const terrain = textured[1] === m;
    const deck = m === road;
    const compact = opt.preset < 2;
    const cols = terrain ? (compact ? 8 : 16) : deck ? (compact ? 5 : 10) : 1;
    if (deck) step = compact ? 3 : 2;
    for (let d = start; d < end; d += step + gap) {
      let off = positions.length / 3;
      for (let z of [d, Math.min(d + step, end)]) {
        for (let i = 0; i <= cols; i++) {
          const u = i / cols,
            x = a + (b - a) * u;
          // Fade displacement out at the barrier and lap seam. Leave the drivable corridor clear.
          const phase = (z / t.len) * Math.PI * 2;
          const ridge = terrain
            ? clamp((Math.abs(x) - 10) / 18, 0, 1) *
              (Math.sin(phase * 53 + x * 0.24) +
                0.55 * Math.sin(phase * 111 - x * 0.37)) *
              (t.id === 2 || t.id === 6 ? 1.75 : 0.48)
            : 0;
          const pos = xyz(z, x, h + (j - h) * u + ridge);
          positions.push(pos.x, pos.y, pos.z);
          uvs.push(u * Math.max(0.1, Math.abs(b - a) / 10), z / 10);
        }
      }
      for (let i = 0; i < cols; i++) {
        const lo = off + i,
          hi = lo + cols + 1;
        indices.push(lo, hi, lo + 1, lo + 1, hi, hi + 1);
      }
    }
    let mesh = new Mesh("course", s),
      data = new VertexData(),
      normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    if (normals[1] < 0) normals = normals.map((n) => -n);
    data.positions = positions;
    data.indices = indices;
    data.normals = normals;
    data.uvs = uvs;
    data.applyToMesh(mesh, deck);
    if (deck) {
      // Deform just the affected strips. Shallow impact bowls stay inside tyre travel.
      const base = Float32Array.from(positions),
        live = base.slice(),
        shade = Float32Array.from(normals);
      const stride = 6 * (cols + 1);
      dent = (d, x) => {
        const center = ((d % t.len) + t.len) % t.len;
        const count = live.length / stride;
        for (let k = -3; k <= 3; k++) {
          const row = (Math.floor(center / step) + k + count) % count;
          for (let edge = 0; edge <= 1; edge++) {
            const dz = gapOnTrack(
              Math.min(t.len, (row + edge) * step) - center,
              t.len,
            );
            for (let col = 0; col <= cols; col++) {
              const dx = a + ((b - a) * col) / cols - x,
                r2 = (dz * dz + dx * dx) / 16;
              if (r2 >= 1) continue;
              const idx = stride * row + 3 * (edge * (cols + 1) + col);
              const depth = 0.055 * (1 - r2) ** 2;
              if (live[idx + 1] <= base[idx + 1] - depth) continue;
              live[idx + 1] = base[idx + 1] - depth;
              const p = xyz(row * step + edge * step, x);
              shade[idx] = -0.035 * (base[idx] - p.x) * (1 - r2);
              shade[idx + 2] = -0.035 * (base[idx + 2] - p.z) * (1 - r2);
            }
          }
        }
        mesh.updateVerticesData("position", live);
        mesh.updateVerticesData("normal", shade);
      };
    }
    // Divide long ribbons so the frustum can reject distant stretches.
    if (indices.length > 1200) {
      mesh.releaseSubMeshes();
      const span = 6 * cols * Math.ceil(270 / (step + gap));
      for (let i = 0; i < indices.length; i += span)
        SubMesh.CreateFromIndices(
          0,
          i,
          Math.min(span, indices.length - i),
          mesh,
        );
    }
    mesh.material = m;
    mesh.receiveShadows = true;
    mesh.freezeWorldMatrix();
  }
  let detail: ReturnType<typeof surfaceMaps> | undefined;
  const textured: StandardMaterial[] = [];
  const road = mat(ice ? "#a4caff" : fire ? "#634851" : "#777787");
  textured.push(road);
  if (ice) road.emissiveColor = col("#153852");
  jumps(s, t, mat);
  const basicPavement = new Texture("/road.webp", s);
  let hdPavement: Texture | undefined;
  road.diffuseTexture = basicPavement;
  road.specularColor = col("#504356");
  road.specularPower = 26;
  const white = mat("#e4e5ef", 0.25),
    orange = mat(ice ? "#48dafa" : "#ff471e", fire ? 1.55 : 0.45),
    steel = mat("#343542"),
    wall = mat("#97929a");
  const sectors: { m: Mesh; list: Matrix[]; buffer: Float32Array }[] = [];
  function instances(m: Mesh, list: Matrix[]) {
    // The small mirror needs walls, rivals, pickups and the roadway.
    // Keep the dense scenery and crowds out of its render pass.
    m.layerMask = 1;
    if (!list.length) {
      m.setEnabled(false);
      return;
    }
    // Allocate once. Cull into the same updatable matrix buffer each time.
    const buffer = new Float32Array(list.length * 16);
    m.doNotSyncBoundingInfo = true;
    m.thinInstanceSetBuffer("matrix", buffer, 16, false);
    m.setEnabled(false);
    sectors.push({ m, list, buffer });
    m.alwaysSelectAsActiveMesh = true;
  }
  // Linked Blender parts use the same route-space coordinates as the driving surface.
  // Batch by geometry, then cull instances with the existing circuit sector pass.
  const pack = await ImportMeshAsync("/circuits/" + t.id + ".glb", s);
  const trims = [
    "#04e4eb",
    "#ffaf23",
    "#ef7742",
    "#8bdb79",
    "#ee54ff",
    "#ffaa28",
    "#69f4ff",
    "#ff4814",
    "#ff324b",
  ];
  const finish = mat("#d9e1ee");
  if (fire) finish.emissiveColor = col("#541e17");
  finish.specularColor = col("#272938");
  const lamp = mat(trims[t.id], 1.45);
  const plan = plans[t.id] as Record<string, number[][]>;
  for (const part of pack.meshes) {
    if (!(part instanceof Mesh) || !part.getTotalVertices()) continue;
    const kind = part.name.split("_")[0];
    const points = plan[kind];
    if (!points) {
      part.setEnabled(false);
      continue;
    }
    part.parent = null;
    part.rotationQuaternion = Quaternion.Identity();
    part.position.setAll(0);
    part.scaling.setAll(1);
    if (fire && !part.name.endsWith("_lit")) {
      // Bake warm bounce from the lava into the shadowed basalt facets.
      const tint = part.getVerticesData("color");
      const positions = part.getVerticesData("position");
      if (tint && positions) {
        for (let i = 0; i < positions.length / 3; i++) {
          const glow = Math.exp(-Math.max(0, positions[i * 3 + 1]) / 13);
          tint[i * 4] = Math.min(1, tint[i * 4] * 2 + 0.29 * glow);
          tint[i * 4 + 1] += 0.07 * glow;
          tint[i * 4 + 2] += 0.055 * glow;
        }
        part.setVerticesData("color", tint, false, 4);
      }
    }
    part.material = part.name.endsWith("_lit") ? lamp : finish;
    part.receiveShadows = true;
    part.isPickable = false;
    instances(
      part,
      points.map(([d, x, size]) =>
        Matrix.Compose(
          new V(size, size, size),
          Quaternion.RotationYawPitchRoll(
            t.pose(d).h + (x < 0 ? Math.PI : 0),
            0,
            0,
          ),
          xyz(d, x),
        ),
      ),
    );
  }
  const night = t.id === 1 || t.id === 4;
  let flow: (time: number) => void = () => {};
  let animate: (d: number, time: number) => void = () => {};
  if (t.id === 8) {
    const circuit = await ImportMeshAsync("/apricot.glb", s);
    circuit.meshes[0].scaling.scaleInPlace(3849 / 3849.3826);
    for (const m of circuit.meshes) {
      m.receiveShadows = true;
      m.computeWorldMatrix(true);
      m.freezeWorldMatrix();
      m.isPickable = false;
    }
    s.fogColor = col("#cddbea");
    s.fogStart = 210;
    s.fogEnd = 850;
  } else {
    strip(-10, 10, 0, 0, road);
    for (let side of [-1, 1]) {
      strip(9.15 * side, 9.15 * side, -0.25, 1.07, wall);
      strip(9.12 * side, 9.12 * side, 0.21, 0.58, steel);
      strip(9.1 * side, 9.1 * side, 0.76, 1.05, orange, 5, 5);
      strip(9.12 * side, 9.6 * side, 1.07, 1.07, steel);
      strip(side * 8.48, side * 9.07, 0.037, 0.037, steel);
      strip(side * 8.48, side * 9.07, 0.049, 0.049, orange, 2.5, 2.5);
      strip(side * 8.2, side * 8.4, 0.035, 0.035, white);
      strip(side * 3.05, side * 3.18, 0.03, 0.03, white, 4, 7);
    }
    const water = M.CreateGround("sea", { width: 5000, height: 5000 }, s);
    water.material = mat(
      ice ? "#95c4ff" : fire ? "#d4310d" : "#3c697a",
      fire ? 1 : 0,
    );

    const mist = [
      "#ffccac",
      "#475580",
      "#ffb982",
      "#bbccdf",
      "#a895ac",
      "#ffcf9f",
      "#93b7dd",
      "#ce5036",
    ][t.id];
    s.fogColor = col(mist);
    s.fogStart = 85;
    s.fogEnd = [730, 410, 590, 420, 430, 420, 455, 365][t.id];
    sun.diffuse = col(
      [
        "#ffb985",
        "#8497ee",
        "#ffca93",
        "#e6f2ff",
        "#e09fff",
        "#ffd2a5",
        "#b3deff",
        "#ff8053",
      ][t.id],
    );
    sun.intensity = night ? 0.66 : 1.28;
    hemi.intensity = night ? 0.52 : 0.84;
    const neon = mat(
      night || ice ? "#53eaff" : fire ? "#ff641a" : "#ffd986",
      1.8,
    );
    flow = climate(s, t, sun, water, env, xyz);
    const packs = [
      ["ship-ocean-liner", "tree_palmDetailedTall", "building-d", "building-k"],
      ["cargo-pile-a", "building-d", "ship-ocean-liner"],
      ["outcrop", "cactus_tall"],
      [ice ? "snowFir" : "ridgeFir", "outcrop"],
      ["building-a", "building-k", "building-d"],
      [
        "district",
        "building-d",
        "building-k",
        "building-a",
        "tree_palmDetailedTall",
      ],
      ["outcrop", ice ? "snowFir" : "ridgeFir"],
      ["outcrop"],
    ];
    const shapes = new Map<string, Matrix[]>();
    let seed = t.id + 27;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    function place(
      key: string,
      d: number,
      x: number,
      y: number,
      w: number,
      h = w,
      l = w,
      r = 0,
    ) {
      if (
        x > 10 &&
        x < 36 &&
        h > 3 &&
        cascadeSites[t.id].some((site) => d >= site - 90 && d < site + 12)
      )
        return;
      if (
        arenaMaps.includes(t.id) &&
        d > arenaD - 250 &&
        d < arenaD + 85 &&
        x > 11 &&
        h > 5
      )
        return;
      if (
        d > tunnels[t.id] &&
        d < tunnels[t.id] + 220 &&
        y > 6 &&
        Math.abs(x) < 10
      )
        return;
      let list = shapes.get(key);
      if (!list) {
        list = [];
        shapes.set(key, list);
      }
      list.push(
        Matrix.Compose(
          new V(w, h, l),
          Quaternion.RotationYawPitchRoll(t.pose(d).h + r, 0, 0),
          xyz(d, x, y),
        ),
      );
    }
    const block = (
      key: string,
      d: number,
      x: number,
      y: number,
      w: number,
      h: number,
      l: number,
      r = 0,
    ) => place(key, d, x, y, w, h, l, r);
    function sign(
      label: string,
      d: number,
      x: number,
      y: number,
      width: number,
      height: number,
      bg = "#151824",
      fg = "#f6ff42",
    ) {
      const tex = new DynamicTexture(
        label,
        { width: 1024, height: 128 },
        s,
        true,
      );
      tex.drawText(label, null, 96, "italic 900 88px sans-serif", fg, bg, true);
      let m = mat("#000000");
      m.emissiveTexture = tex;
      m.disableLighting = true;
      const panel = M.CreatePlane(
        label,
        { width, height, sideOrientation: Mesh.DOUBLESIDE },
        s,
      );
      panel.position = xyz(d, x, y);
      panel.rotation.y = t.pose(d).h;
      panel.material = m;
    }
    const labels = [
      "FERRY  /  TERMINAL",
      "FREIGHT   08",
      "MESA   /   701",
      "PINECREST   DAM",
      "CENTRAL   STATION",
      "MUMBAI  /  400001",
      "GLACIER   CROWN",
      "INFERNO   RIFT",
    ];
    sign("A P E X    / /    R I O T", 0, 0, 6.3, 20, 2.3);
    sign(labels[t.id], 112, -14, 5, 11, 1.45);
    for (const side of [-1, 1]) {
      block("steel", 0, 9.8 * side, 3, 0.6, 7.2, 0.65);
      block("light", -0.35, 9.8 * side, 3, 0.22, 6, 0.1);
      for (let d = 12; d < t.len; d += night ? 34 : 58) {
        let x = side * 9.8;
        if (t.id !== 2 || d % 116 === 12) {
          block("steel", d, x, 4, 0.14, 8, 0.14);
          block("steel", d, x - side * 1.25, 8, 2.65, 0.16, 0.17);
          block("light", d, x - side * 2, 7.87, 1.6, 0.09, 0.23);
          if (night) {
            block("light", d, x - side * 0.09, 4, 0.06, 4, 0.08);
            block("light", d, x - side * 2, 0.038, 0.16, 0.02, 2.4);
          }
        }
      }
      for (let d = 20; d < t.len; d += 10) {
        let k = t.bend(d + 20);
        if (k * side < -0.0043) {
          block("steel", d, side * 9.35, 1.86, 0.24, 1.55, 2.1);
          for (let j = 0; j < 2; j++)
            block("orange", d + j * 0.82, side * 9.17, 1.89, 0.12, 1.22, 0.32);
        }
        block("light", d, side * 9.06, 0.66, 0.06, 0.099, 0.34);
      }
    }
    for (let d = 0; d < t.len; d += 12) {
      let u = d / t.len;
      if (t.id === 0) {
        if (d === 60 || d === 312 || d === 5040)
          place("ship-ocean-liner", d, 58, -4, 35);
        if (d % 48 === 0 && u < 0.11) place("building-d", d, -37, -3, 19);
        if (u < 0.105 || u > 0.37) {
          if (d % 24 === 0)
            place("tree_palmDetailedTall", d, -13, -1, 8 + rnd() * 7);
          if (d % 60 === 0)
            place("building-k", d, -68 - rnd() * 33, -10, 32 + rnd() * 57);
          if (u > 0.58 && u < 0.88 && d % 24 === 0)
            place("tree_palmDetailedTall", d, 14, -1, 11);
        } else if (d % 120 === 0) {
          for (let h of [-1, 1]) {
            block("wall", d, h * 11, 4, 1.7, 58, 2);
            block("light", d, h * 11, 33.1, 1.7, 0.25, 2.1);
            for (let j = 1; j < 6; j++)
              for (let f of [-1, 1]) {
                const bottom = xyz(d + f * j * 10, h * 9.48, 1);
                const top = xyz(d, h * 11, 31 - j * 0.75);
                const axis = top.subtract(bottom);
                const rope = M.CreateCylinder(
                  "stay",
                  {
                    height: axis.length(),
                    diameter: 0.13,
                    tessellation: 5,
                  },
                  s,
                );
                rope.material = white;
                rope.position = V.Center(bottom, top);
                rope.rotationQuaternion = Quaternion.FromUnitVectorsToRef(
                  V.Up(),
                  axis.normalize(),
                  Quaternion.Identity(),
                );
                rope.freezeWorldMatrix();
              }
          }
        }
      } else if (t.id === 1) {
        for (let h of [-1, 1]) {
          if ((Math.floor(d / 360) + h) % 3 === 0) {
            if (d % 48 === 0) place("building-d", d, h * 38, -1, 19);
          } else if (d % 24 === 0)
            place("cargo-pile-a", d, h * 22, 0, 6 + rnd() * 4);
        }
        if (d % 240 === 0) {
          block("orange", d, 30, 13, 2, 27, 2);
          block("orange", d, 22, 27, 49, 1.3, 1.3);
          block("light", d, 22, 26.27, 49, 0.15, 0.15);
          block("steel", d, 4, 22, 0.16, 9, 0.16);
          place("ship-ocean-liner", d, 86, -4, 26);
        }
      } else if (t.id === 2) {
        for (let h of [-1, 1]) {
          let size = 9 + rnd() * 14;
          if (h === -1 || u < 0.21 || u > 0.43)
            place(
              "outcrop",
              d,
              h * (23 + size),
              -6,
              size * 0.44,
              size * (0.8 + rnd() * 2),
              size * 0.44,
              rnd() * 3,
            );
          if (rnd() < 0.45)
            place("cactus_tall", d, h * 13, -0.35, 2 + rnd() * 3);
        }
        if (d >= 1740 && d < 2052) block("rock", d, 0, 11, 32, 10, 14);
      } else if (t.id === 3) {
        if (u < 0.4 || u > 0.49) {
          for (let h of [-1, 1]) {
            for (let j = 0; j < 3; j++)
              place(
                ice ? "snowFir" : "ridgeFir",
                d + rnd() * 11,
                h * (14 + j * 13 + rnd() * 7),
                -2,
                10 + rnd() * 17,
              );
            if (d % 24 === 0) place("outcrop", d, h * 29, -4, 6);
          }
        } else {
          block("wall", d, 0, -52, 19, 104, 14);
          if (d % 72 === 0) block("wall", d, 13, 1, 6, 12, 10);
        }
      } else if (t.id === 5) {
        if (d % 24 === 0 && (u < 0.23 || (u > 0.52 && u < 0.74)))
          for (const side of [-1, 1])
            place(
              "district",
              d,
              side * 19.2,
              -0.75,
              15.6,
              10 + rnd() * 5,
              10,
              Math.PI / 2,
            );

        for (const h of [-1, 1]) {
          if (d % 36 === 0)
            place(
              ["building-d", "building-k", "building-a"][Math.floor(rnd() * 3)],
              d,
              h * (35 + rnd() * 7),
              -2,
              22,
              18 + rnd() * 62,
              24,
            );
          if (d % 72 === 0)
            place("building-k", d + 15, h * 84, -6, 28, 60 + rnd() * 83, 31);
          if (d % 36 === 24 && d > 60)
            place("tree_palmDetailedTall", d, h * 17, -1, 9 + rnd() * 6);
        }
      } else if (ice || fire) {
        for (const h of [-1, 1]) {
          const scale = 4 + rnd() * 9;
          place(
            "outcrop",
            d,
            h * (26 + scale),
            -3,
            scale,
            scale * 2.2,
            scale,
            rnd() * 3,
          );
          if (ice && rnd() < 0.5)
            place(ice ? "snowFir" : "ridgeFir", d, h * 20, -1, 8 + 12 * rnd());
          if (d % 48 === 0)
            for (let k = 0; k < 3; k++) {
              const w = 1 + rnd() * 3;
              place(
                "spire",
                d + k * 2,
                h * (18 + rnd() * 6),
                1 + w * 1.3,
                w,
                w * (2.6 + rnd() * 3),
                w,
              );
            }
        }
      } else {
        if (u > 0.302 && u < 0.379) block("steel", d, 0, 8, 34, 2, 14);
        for (let h of [-1, 1])
          if (d % 36 === 0)
            place(
              rnd() < 0.5 ? "building-a" : "building-k",
              d,
              h * (44 + rnd() * 17),
              -3,
              32,
              40 + rnd() * 96,
              32,
            );
        if (u > 0.6 && u < 0.72) {
          block("steel", d, -5, 10, 14, 1, 14);
          block("light", d, 0, 9.43, 0.28, 0.05, 14);
        }
      }
    }
    const ground = mat(
      [
        "#61626c",
        "#3e4156",
        "#bb7048",
        "#46593d",
        "#333346",
        "#826d66",
        "#c4e0ff",
        "#351827",
      ][t.id],
    );
    textured.push(ground);
    if (t.id === 0) {
      strip(-130, -9, -1, -0.3, ground, 4, 0, 0, 600);
      strip(-130, -9, -1, -0.3, ground, 4, 0, 2050, t.len);
    } else if (t.id === 3) {
      strip(-37, 37, -1, -1, ground, 4, 0, 0, 2400);
      strip(-37, 37, -1, -1, ground, 4, 0, 2940, t.len);
    } else strip(-42, 42, -1, -1, ground);
    if (t.id === 2) {
      sign("BRAKE   /   150 M", 2520, 0, 6, 17, 2, "#b42714", "#ffffff");
      for (let h of [-1, 1])
        strip(h * 10, h * 10, -1, 7, steel, 4, 0, 1734, 2052);
    }
    if (t.id === 4) {
      sign("CENTRAL   /   EXPRESS   >>>", 4180, 0, 6.5, 18, 2);
      strip(2, 2, 0, 1.2, orange, 3, 0, 4240, 4530);
      strip(1.9, 2.1, 1.2, 1.2, white, 3, 0, 4240, 4530);
      strip(3, 8, 0.031, 0.031, neon, 1, 6, 4240, 4260);
    }
    for (let i = 1; i < 20; i++)
      for (let h of [-1, 1])
        block("light", (t.len * i) / 20, h * 9.08, 2, 0.17, 3, 0.18);
    const { palette, panels } = roadside(s, t, place, mat, rnd);
    animate = wildlife(s, t, mat);
    if (ice || fire) {
      const crystal = M.CreateCylinder(
        "spire",
        { diameterTop: 0.025, diameterBottom: 1, height: 1, tessellation: 5 },
        s,
      );
      crystal.material = mat(ice ? "#4bd2ff" : "#ec350d", ice ? 0.5 : 0.81);
      instances(crystal, shapes.get("spire")!);
      if (fire)
        for (const h of [-1, 1]) {
          strip(9.56 * h, 16 * h, -0.82, -0.82, orange);
          strip(10 * h, 10.48 * h, -0.8, -0.8, neon, 3, 2);
        }
    }
    for (const [key, m] of Object.entries(panels)) {
      const list = shapes.get(key);
      if (list) {
        const plane = M.CreatePlane(key, { size: 1 }, s);
        plane.material = m;
        instances(plane, list);
      }
    }
    for (let [name, m] of Object.entries({
      ...palette,
      steel,
      orange,
      wall,
      light: neon,
      rock: mat("#a95331"),
    })) {
      const list = shapes.get(name);
      if (!list) continue;
      let box = name.startsWith("round-")
        ? M.CreateSphere(name, { diameter: 1, segments: 6 }, s)
        : M.CreateBox(name, {}, s);
      box.material = m;
      instances(box, list);
    }
    await Promise.all(
      packs[t.id].map(async (key) => {
        let list = shapes.get(key);
        if (!list) return;
        const model = await ImportMeshAsync("/" + key + ".glb", s);
        const root = model.meshes[0],
          { min, max } = root.getHierarchyBoundingVectors(true);
        let scale = 1 / Math.max(0.01, max.y - min.y);
        for (let child of model.meshes) {
          if (!(child instanceof Mesh) || !child.getTotalVertices()) continue;
          const m = child.material as PBRMaterial;
          if (m) {
            m.metallic = 0;
            m.roughness = 0.95;
            m.backFaceCulling = false;
            m.environmentIntensity = 0.35;
            if (t.id === 2 && key === "outcrop") m.albedoColor = col("#b6552c");
            if (key === "outcrop" && (ice || fire))
              m.albedoColor = col(ice ? "#6faccf" : "#321323");
            if (night) m.emissiveColor = new C(0.021, 0.028, 0.06);
          }
          let offset = child
            .computeWorldMatrix(true)
            .clone()
            .multiply(Matrix.Translation(0, -min.y, 0))
            .multiply(Matrix.Scaling(scale, scale, scale));
          if (m && key.startsWith("tree") && m.albedoColor.g > m.albedoColor.r)
            m.albedoColor = col("#123e2b");
          child.parent = null;
          child.position.setAll(0);
          child.rotationQuaternion = Quaternion.Identity();
          child.scaling.setAll(1);
          instances(
            child,
            list.map((a) => offset.multiply(a)),
          );
        }
      }),
    );
  }
  for (let i = 0; i < 32; i++)
    strip(
      i * 0.56 - 9,
      i * 0.56 - 8.44,
      0.05,
      0.05,
      i % 2 ? white : steel,
      0.55,
      0,
      0,
      0.55,
    );
  const plateTexture = new DynamicTexture(
    "plate",
    { width: 256, height: 80 },
    s,
    true,
  );
  plateTexture.drawText(
    "A P E X",
    null,
    58,
    "bold 52px sans-serif",
    "#ffede0",
    "#11111d",
    true,
  );
  const plateMaterial = mat("#000000");
  plateMaterial.emissiveTexture = plateTexture;
  plateMaterial.disableLighting = true;
  const nodes = await Promise.all(
    drivers.map(async (p) => {
      let root = new TransformNode(p.id, s);
      const model = await ImportMeshAsync("/" + cars[p.car].asset + ".glb", s);
      const body = new TransformNode("suspension", s);
      body.parent = root;
      if (cars[p.car].asset === "f1-2022")
        model.meshes[0].scaling.scaleInPlace(5.63 / 7.463);
      model.meshes[0].parent = body;
      aeroKit(s, body, p.car);
      if (cars[p.car].asset === "car8") rickshawBadge(s, body, mat);
      const bumper =
        -cars[p.car].halfLength - (cars[p.car].asset === "car8" ? 0 : 0.015);
      // Hinged rear vent. The mount tears loose at low health.
      const vent = M.CreateBox(
        "rear diffuser",
        { width: 1.14, height: 0.11, depth: 0.18 },
        s,
      );
      vent.parent = body;
      vent.position.set(0, 0.27, bumper + 0.035);
      vent.material = mat("#21232b");
      for (const x of [-0.48, -0.24, 0, 0.24, 0.48]) {
        const fin = M.CreateBox(
          "fin",
          { width: 0.028, height: 0.145, depth: 0.23 },
          s,
        );
        fin.parent = vent;
        fin.position.set(x, -0.034, 0);
        fin.material = vent.material;
      }
      // Place the local plate against the bumper of the selected GLB.
      if (p.id === id && cars[p.car].asset === "car8") {
        const plate = M.CreatePlane(
          "plate",
          {
            width: 0.51,
            height: 0.19,
          },
          s,
        );
        plate.parent = body;
        plate.position.set(0, 0.884, bumper);
        plate.material = plateMaterial;
      }
      let brakes: PBRMaterial[] = [];
      for (const mesh of model.meshes) {
        let m = mesh.material;
        if (m instanceof PBRMaterial) {
          m.environmentIntensity = 0.69;
          if (m.name === "BlueLights" || m.name === "WhiteLights") {
            m.albedoColor = col("#111111");
            m.emissiveColor = C.Black();
          }
          if (m.name.startsWith("paint")) {
            m.albedoColor = col(cars[p.car].color).toLinearSpace();
            m.metallic = 0.58;
            m.roughness = 0.22;
          }
          if (m.name.includes("Window")) {
            m.albedoColor = col("#090e18");
            m.metallic = 0.8;
            m.roughness = 0.12;
          }
          if (/Tail|Brake/.test(m.name)) brakes.push(m);
          if (m.name === "Headlights") m.emissiveColor = new C(1, 1, 1);
        }
      }
      const wheels = model.transformNodes
        .concat(model.meshes)
        .filter(
          (m) => m.name.startsWith("wheel") && !m.name.includes("primitive"),
        );
      let tag = M.CreatePlane("tag", { width: 3, height: 0.63 }, s);
      tag.parent = root;
      tag.billboardMode = Mesh.BILLBOARDMODE_ALL;
      tag.position.y = 2.5;
      let label = new DynamicTexture(
        "rival",
        { width: 384, height: 80 },
        s,
        true,
      );
      label.drawText(
        p.name,
        null,
        56,
        "bold 43px sans-serif",
        "#ffffff",
        "#131728",
        true,
      );
      const badge = mat("#000000");
      badge.disableLighting = true;
      badge.emissiveTexture = label;
      tag.material = badge;
      return { tag, root, brakes, wheels, body, vent, bumper };
    }),
  );
  sun.shadowMinZ = 0.2;
  sun.shadowMaxZ = 170;
  sun.shadowFrustumSize = 98;
  const shadowSize = () =>
    opt.preset === 3 ? 2048 : opt.preset === 2 ? 1536 : 1024;
  const shadow = new ShadowGenerator(shadowSize(), sun);
  shadow.usePercentageCloserFiltering = true;
  shadow.bias = 0.00045;
  shadow.normalBias = 0.028;
  shadow.setDarkness(0.34);
  for (const node of nodes)
    for (const mesh of node.body.getChildMeshes()) {
      mesh.receiveShadows = true;
      shadow.addShadowCaster(mesh, false);
    }
  for (const { m } of sectors)
    if (
      ["steel", "wall", "gate"].includes(m.name) ||
      (t.id === 5 && m.name.includes("Cube"))
    )
      shadow.addShadowCaster(m, false);
  const skySystem = atmosphere(s, cam, dome, sky, t.id);
  const wake = raceParticles(s, t.id);
  const drawEffects = effects(
    s,
    t,
    nodes.map((n) => n.root),
    xyz,
  );
  const parts = nodes.map(({ root, tag }) =>
    root.getChildMeshes().filter((m) => m !== tag),
  );
  const hubHeight = new WeakMap<TransformNode, number>();
  const fragments = nodes.map(() => {
    const m = M.CreateBox(
      "loose trim",
      { width: 1.14, height: 0.11, depth: 0.18 },
      s,
    );
    m.material = mat("#282532");
    m.setEnabled(false);
    return { m, life: 0, broken: false };
  });
  let lastCull = -999,
    ready = false,
    follow = 0,
    shock = 0;
  const lights = new GlowLayer("bloom", s, {
    mainTextureRatio: 0.4,
    camera: cam,
  });
  lights.intensity = 0.33;
  lights.isEnabled = opt.bloom;
  tunnel(s, t, xyz, mat);
  const battle = clash(s, t, xyz, mat);
  const grade = grading(cam, t.id);
  const initialFog = s.fogEnd,
    originalSun = sun.intensity,
    originalSky = hemi.intensity;
  const reflect = sky.clone()!;
  reflect.coordinatesMode = Texture.FIXED_EQUIRECTANGULAR_MODE;
  reflect.level = ice ? 0.32 : night ? 0.19 : 0.075;
  const paint = s.materials.filter(
    (m) => m instanceof PBRMaterial,
  ) as PBRMaterial[];
  let scale = opt.scale,
    slowFrames = 0,
    fastFrames = 0;
  function frameTime(ms: number) {
    if (!opt.adaptive || document.hidden || opt.cap < 30) return;
    // Use sustained misses, not a single loading hitch. Raise detail
    // more slowly than we lower it to avoid oscillating at the limit.
    const budget = 1000 / Math.min(opt.cap, 60);
    slowFrames =
      ms > budget * 1.32 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    fastFrames = ms < budget * 1.09 ? fastFrames + 1 : 0;
    if (slowFrames < 12 && fastFrames < 180) return;
    const next = clamp(
      Math.round((scale + (slowFrames >= 12 ? -0.1 : 0.05)) * 100) / 100,
      0.5,
      opt.scale,
    );
    if (scale !== next) engine.setHardwareScalingLevel(1 / (scale = next));
    slowFrames = fastFrames = 0;
  }
  function configure() {
    skySystem.configure();
    if (opt.textures && t.id !== 8) detail ??= surfaceMaps(s);
    for (const m of textured) {
      m.bumpTexture = opt.textures ? (detail?.normal ?? null) : null;
      m.ambientTexture = opt.textures ? (detail?.ao ?? null) : null;
    }
    road.specularTexture = opt.textures ? (detail?.gloss ?? null) : null;
    road.useGlossinessFromSpecularMapAlpha = opt.textures;

    s.shadowsEnabled = opt.shadows;
    if (opt.shadows) {
      const soft = opt.preset >= 2 && engine.webGLVersion > 1;
      if (soft) shadow.useContactHardeningShadow = true;
      else shadow.usePercentageCloserFiltering = true;
      shadow.contactHardeningLightSizeUVRatio = 0.016;
      if (shadow.mapSize !== shadowSize()) shadow.mapSize = shadowSize();
      shadow.filteringQuality =
        opt.preset === 3
          ? ShadowGenerator.QUALITY_HIGH
          : opt.preset === 1
            ? ShadowGenerator.QUALITY_LOW
            : ShadowGenerator.QUALITY_MEDIUM;
      sun.shadowFrustumSize = opt.preset === 3 ? 112 : 88;
    }
    scale = opt.scale;
    slowFrames = fastFrames = 0;
    engine.setHardwareScalingLevel(1 / opt.scale);
    lights.isEnabled = opt.bloom;

    for (let m of paint)
      m.environmentIntensity = opt.reflections
        ? m.name.startsWith("paint") || m.name.includes("Window")
          ? 0.89
          : 0.34
        : 0;
    road.reflectionTexture = opt.reflections ? reflect : null;
    road.diffuseTexture =
      opt.textures && t.id !== 8
        ? (hdPavement ??= new Texture("/circuits/asphalt.webp", s))
        : basicPavement;
    road.diffuseTexture!.updateSamplingMode(
      opt.textures
        ? Texture.TRILINEAR_SAMPLINGMODE
        : Texture.NEAREST_SAMPLINGMODE,
    );
    road.diffuseTexture!.anisotropicFilteringLevel = opt.textures ? 8 : 1;
  }
  configure();
  await s.whenReadyAsync();
  return {
    ready: () => s.whenReadyAsync(),
    configure,
    frameTime,
    scale: () => scale,
    dispose: () => s.dispose(),
    render: (state: any, dt: number, rear: boolean, age = 0) => {
      const focus = state.focus || id;
      let me: Driver = state.drivers.find((p: Driver) => p.id === focus);
      state.drivers.forEach((p: Driver, i: number) => {
        let { root, brakes, wheels, tag, body } = nodes[i];
        const gap = gapOnTrack(p.d - me.d, t.len);
        root.setEnabled(
          p.id === focus || (p.online && !p.finish && Math.abs(gap) < 225),
        );
        const f = fragments[i];
        if (!f.broken && p.hp < 25 && root.isEnabled()) {
          f.life = 1;
          f.m.position = xyz(p.d - cars[p.car].halfLength, p.x, 0.42);
        }
        f.broken = p.hp < 25;
        f.life = Math.max(0, f.life - dt);
        f.m.setEnabled(f.life > 0);
        if (f.life) {
          f.m.rotation.x += dt * 12;
          f.m.position.y += dt * (8 * f.life - 5);
        }
        if (!root.isEnabled()) return;
        if (p.id === focus) {
          tag.setEnabled(false);
          if (parts[i][0].layerMask === 2)
            for (const m of parts[i]) m.layerMask = 3;
        } else {
          // Keep the car between the lens and the player in the mirror
          // without drawing its roof or nameplate over the chase camera.
          const ahead = rear ? -gap : gap;
          const mask =
            ahead < -2 && ahead > -12 && Math.abs(me.x - p.x) < 2.6 ? 2 : 3;
          if (parts[i][0].layerMask !== mask)
            for (const mesh of parts[i]) mesh.layerMask = mask;
          tag.layerMask = (ahead > 2 ? 1 : 0) | (gap < -6 ? 2 : 0);
          tag.setEnabled(Math.abs(gap) < 62 && tag.layerMask !== 0);
        }
        const { vent, bumper } = nodes[i];
        const broken = p.hp < 35;
        vent.setEnabled(
          !f.broken && !p.wreck && cars[p.car].asset !== "f1-2022",
        );
        vent.rotation.z = broken ? 0.24 + 0.045 * Math.sin(p.d * 1.7) : 0;
        vent.position.y = broken ? 0.21 : 0.27;
        vent.position.z = bumper + (broken ? -0.14 : 0.035);
        let pos = xyz(p.d, p.x, p.lift);
        root.position = pos;
        let h = t.pose(p.d).h;
        root.rotation.set(
          -Math.atan2(xyz(p.d + 2, p.x).y - xyz(p.d - 2, p.x).y, 4),
          h + p.yaw,
          t.id === 8
            ? Math.atan2(xyz(p.d, p.x + 1).y - xyz(p.d, p.x - 1).y, 2)
            : 0,
        );
        body.rotation.set(
          p.pitch +
            (p.air ? -p.vy * 0.012 : p.lift ? -Math.atan(jump.slope) : 0),
          0,
          p.roll,
        );
        body.position.y =
          (p.heave ?? 0) + Math.max(0, Math.abs(p.roll) - 0.055) * 0.65;
        for (let m of brakes)
          m.emissiveColor.set(p.braking ? 6 : 1, 0.01, 0.01);
        for (let w of wheels) {
          if (!hubHeight.has(w)) hubHeight.set(w, w.position.y);
          const rest = hubHeight.get(w)!;
          const load = clamp(
            p.pitch * w.position.z - p.roll * w.position.x,
            -0.095,
            0.095,
          );
          const bump =
            ripple(p.d + w.position.z, p.x + w.position.x, t) - (p.heave ?? 0);
          w.position.y = rest + (p.air ? -0.065 : load + bump);
          w.scaling.y = 1 - Math.max(0, load) * 0.48;
          w.rotationQuaternion = null;
          w.rotation.x =
            cars[p.car].asset === "car8" ? p.d * 3 : p.d / Math.max(0.25, rest);
          if (w.position.z > 0)
            w.rotation.y = (0.43 - 0.19 * clamp(p.v / 75, 0, 1)) * p.steer;
        }
      });
      for (const burst of state.bursts ?? [])
        if (burst.kind === "hit" && burst.color === 10)
          dent?.(burst.d, burst.x);
      drawEffects(state, me, dt, age);
      const tall = cars[me.car].tall,
        center = xyz(me.d, me.x, me.lift * 0.8);
      // Track velocity through a drift. Hold a fixed chase distance in world
      // space so a steering reversal cannot pull the player toward the lens.
      const heading = t.pose(me.d).h + me.travel * 0.72 + me.yaw * 0.28;
      if (!ready) follow = heading;
      follow +=
        Math.atan2(Math.sin(heading - follow), Math.cos(heading - follow)) *
        (1 - Math.exp(-dt * 8));
      const sign = rear ? -1 : 1,
        dir = new V(Math.sin(follow), 0, Math.cos(follow));
      // Leave room for the skill row below the car on narrow screens.
      const portrait = clamp(
        (1 - engine.getRenderWidth() / engine.getRenderHeight()) * 2,
        0,
        1,
      );
      const distance =
        (tall
          ? 8.1
          : 7.04 + Math.max(0, cars[me.car].halfLength - 2.25) * 1.8) +
        portrait * 3.6;
      const p = center.subtract(dir.scale(sign * distance));
      // Stop the chase camera clipping through the barrier when the rear
      // swings out under counter-steer.
      const tangent = t.pose(me.d).h;
      const x = me.x - sign * distance * Math.sin(follow - tangent);
      const { left, right } = t.bounds(me.d - sign * distance);
      if (x < left - 0.5 || x > right + 0.5) {
        const dx = clamp(x, left - 0.5, right + 0.5) - me.x;
        const dz = -sign * Math.sqrt(Math.max(0, distance ** 2 - dx ** 2));
        p.x = center.x + dx * Math.cos(tangent) + dz * Math.sin(tangent);
        p.z = center.z - dx * Math.sin(tangent) + dz * Math.cos(tangent);
      }
      p.y =
        xyz(me.d - sign * distance, me.x).y +
        me.lift * 0.8 +
        (tall ? 3.15 : 2.46);
      cam.position = p;
      const target = center.add(dir.scale(sign * 17));
      target.y =
        xyz(me.d + sign * 17).y +
        me.lift * 0.45 +
        (tall ? 0.93 : 0.5) -
        portrait * 1.2;
      cam.setTarget(target);
      if (state.phase) {
        if (s.activeCameras?.length !== (state.cinema ? 1 : 2))
          s.activeCameras = state.cinema ? [cam] : [cam, mirror];
        mirror.position = xyz(
          me.d - Math.max(2.8, cars[me.car].halfLength + 0.35),
          me.x,
          1.61 + me.lift,
        );
        mirror.setTarget(xyz(me.d - 22, me.x, 0.86 + me.lift * 0.25));
      }
      for (const b of state.bursts || []) {
        if (b.kind === "strike")
          shock = Math.max(
            shock,
            1 - Math.abs(gapOnTrack(b.d - me.d, t.len)) / 85,
          );
      }
      shock = Math.max(0, shock - dt * 4.5);
      sun.position = xyz(me.d + 18).subtract(sun.direction.scale(78));
      const seconds = performance.now() * 0.001;
      const racing = Math.max(0, state.time ?? 0);
      const {
        front,
        tunnel: cover,
        rain,
      } = conditions(t.id, racing, me.d, t.len);
      reflect.level = (ice ? 0.32 : night ? 0.19 : 0.075) + rain * 0.24;
      road.specularPower = (opt.textures ? 72 : 26) + rain * 105;
      const impact = battle(me.d, racing);
      if (opt.shake) shock = Math.max(shock, impact);
      const dark = front * (1 - cover);
      sun.intensity = originalSun * (1 - 0.56 * dark) * (1 - 0.72 * cover);
      hemi.intensity = originalSky * (1 - 0.19 * dark);
      s.fogEnd = initialFog * (1 - (t.id === 7 ? 0.22 : 0.38) * dark);
      skySystem.update(seconds, dark);
      grade(me, seconds, dark, cover, impact);
      wake(
        me,
        center,
        t.pose(me.d).h + me.yaw,
        cars[me.car].wheelbase * 0.5,
        rain,
        front,
        cover,
      );
      flow(seconds);
      animate(me.d, seconds);
      cam.fov +=
        (0.82 +
          portrait * 0.18 +
          me.v * 0.0014 +
          (me.boost ? 0.09 : 0) -
          cam.fov) *
        Math.min(1, dt * 6);

      if (opt.shake && me.hit) {
        const force = clamp(me.impact / 16, 0, 1) * me.hit;
        cam.position.y += Math.sin(performance.now() * 0.105) * force * 0.31;
        cam.rotation.z =
          me.roll * 0.15 + Math.cos(performance.now() * 0.071) * force * 0.025;
      } else cam.rotation.z = 0;
      if (opt.shake && shock) {
        cam.position.y += 0.11 * shock * Math.sin(performance.now() * 0.098);
        cam.rotation.z += 0.013 * shock * Math.cos(performance.now() * 0.068);
      }
      if (state.camera && !rear && !state.cinema) {
        const cockpit = state.camera === 2;
        const eye = (tall ? 1.56 : 1.09) + (cockpit ? 0.06 : -0.15);
        const offset = cockpit ? 0.18 : cars[me.car].halfLength - 0.35;
        const forward = new V(
          Math.sin(tangent + me.yaw),
          0,
          Math.cos(tangent + me.yaw),
        );
        cam.position = center.add(forward.scale(offset));
        cam.position.y += eye + me.lift * 0.2;
        const look = center.add(forward.scale(25));
        look.y +=
          eye + xyz(me.d + 14, me.x).y * 1.78 - xyz(me.d, me.x).y * 1.78 - 0.6;
        cam.setTarget(look);
        cam.rotation.z = me.roll * 0.42;
        const idx = state.drivers.indexOf(me);
        for (const m of parts[idx]) m.layerMask = 2;
      }
      if (opt.shake && !state.cinema)
        cam.position.y +=
          Math.sin(seconds * 89) * 0.016 * clamp(me.v / 85, 0, 1) ** 2;
      if (state.cinema) {
        const angle = 0.32 + state.cinema * 0.68;
        cam.position = xyz(
          me.d - 6 * Math.cos(angle),
          clamp(me.x + 5 * Math.sin(angle), -7.6, 7.6),
          1.48 + 1.45 * Math.cos(angle) ** 2,
        );
        cam.setTarget(xyz(me.d, me.x, tall ? 1 : 0.78));
        cam.fov = 0.68;
      }
      if (state.garage) {
        cam.position = xyz(me.d - 4.7, me.x + 3.7, tall ? 2.3 : 1.88);
        cam.setTarget(xyz(me.d, me.x, tall ? 1 : 0.67));
        cam.fov = 0.63;
      }
      if (Math.abs(me.d - lastCull) > 48) {
        lastCull = me.d;
        for (const { m, list, buffer } of sectors) {
          let n = 0;
          for (const a of list) {
            const u = a.m;
            if (
              (u[12] - p.x) ** 2 + (u[14] - p.z) ** 2 <
              (m.name.includes("Cube")
                ? 155
                : m.name.startsWith("marker") || m.name.startsWith("rail")
                  ? 175
                  : m.name.startsWith("vista") && opt.preset >= 2
                    ? 510
                    : 325) **
                2
            ) {
              buffer.set(u, n);
              n += 16;
            }
          }
          m.setEnabled(n > 0);
          if (n) {
            m.thinInstanceCount = n / 16;
            m.thinInstanceBufferUpdated("matrix");
            m.thinInstanceRefreshBoundingInfo(false);
          }
        }
      }
      ready = true;
      s.render();
    },
  };
}
