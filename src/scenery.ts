import { cars as vehicleSpecs } from "./shared";
import {
  C,
  DynamicTexture,
  M,
  Mesh,
  Scene,
  StandardMaterial,
  Texture,
  TransformNode,
  V,
  VertexData,
} from "./babylon";
import { jump, Track } from "./shared";
type Place = (
  key: string,
  d: number,
  x: number,
  y: number,
  w: number,
  h?: number,
  l?: number,
  r?: number,
) => void;
type Material = (color: string, em?: number) => StandardMaterial;

// Static scenery shares the course's instance batches. Dimensions are in metres.
export function roadside(
  s: Scene,
  t: Track,
  put: Place,
  mat: Material,
  random: () => number,
) {
  const palette: Record<string, StandardMaterial> = {
    saffron: mat("#ff7517", 0.35),
    green: mat("#069459", 0.28),
    ivory: mat("#fff5cf", 0.22),
    yellow: mat("#ffd331", 0.22),
    crimson: mat("#db2940", 0.23),
    black: mat("#151327"),
    skin: mat("#ad684a", 0.15),
    turquoise: mat("#27cdd5", 0.2),
    snow: mat("#b7e7ff", 0.26),
  };
  const poster = mat("#000000");
  poster.disableLighting = true;
  poster.emissiveTexture = new Texture("/portrait.webp", s);
  function label(name: string, text: string, bg: string, fg: string) {
    const tex = new DynamicTexture(name, { width: 512, height: 128 }, s, true);
    tex.drawText(text, null, 88, "bold 64px sans-serif", fg, bg, true);
    const m = mat("#000000");
    m.disableLighting = true;
    m.emissiveTexture = tex;
    return m;
  }
  const panels: Record<string, StandardMaterial> = {
    poster,
    chai: label("stall", "CHAI TAPRI", "#941d15", "#ffea83"),
    snack: label("snack", "VADA PAV", "#13634e", "#fff4bc"),
  };
  for (let d = 68, j = 0; d < t.len; d += 620, j++) {
    const side = j % 2 ? -1 : 1,
      x = side * 14.8,
      r = -side * 0.4;
    put("steel", d + 0.6, x, 1.27, 0.9, 4.37, 0.68);
    put("black", d + 0.1, x, 8.4, 8.9, 11, 0.23, r);
    put("poster", d - 0.12, x + Math.sin(r) * -0.12, 8.4, 8.42, 10.52, 1, r);
    for (const h of [-5.39, 5.39])
      put("light", d - 0.2, x, 8.4 + h, 8.86, 0.085, 0.21, r);
  }
  function tapri(d: number, x: number) {
    put("green", d, x, 0.5, 6.2, 1.45, 3.5);
    put("ivory", d, x, 1.32, 6.5, 0.2, 3.67);
    put("saffron", d + 1.69, x, 2.63, 6, 2.4, 0.13);
    for (const a of [-2.83, 2.83])
      put("steel", d - 1.42, x + a, 2.56, 0.16, 2.5, 0.16);
    for (let j = -5; j <= 5; j++) {
      const col = j % 2 ? "ivory" : "crimson";
      put(col, d, x + j * 0.61, 4, 0.61, 0.2, 4.36);
      put(col, d - 2.1, x + j * 0.61, 3.75, 0.61, 0.44, 0.12);
    }
    put("chai", d - 2.24, x, 4.67, 6.55, 1.45, 1);
    put("snack", d - 1.79, x, 0.77, 3.76, 0.93, 1);
    put("skin", d, x, 2.66, 0.53, 0.56, 0.51);
    put("ivory", d, x, 2, 0.94, 0.83, 0.55);
    put("black", d, x, 2.97, 0.64, 0.16, 0.53);
    put("steel", d - 1.05, x - 1.65, 1.8, 0.74, 0.81, 0.72);
    put("ivory", d - 1.05, x - 1.65, 2.24, 0.81, 0.09, 0.81);
    for (let j = 0; j < 6; j++)
      put("yellow", d - 1.49, x + 0.38 * j, 1.62, 0.23, 0.36, 0.24);
  }
  for (let d = 46; d < t.len; d += t.id === 5 ? 380 : 1320) {
    tapri(d, -14.65);
    if (t.id === 5) {
      // Marigold-coloured gateway with a tricolour fascia and string lights.
      for (const h of [-1, 1]) {
        put("saffron", d + 72, h * 10.9, 4.2, 2.46, 10, 2.46);
        for (const y of [1, 6, 9])
          put("ivory", d + 72, h * 10.9, y, 3.1, 0.43, 3);
        for (let j = 0; j < 8; j++)
          put(
            "yellow",
            d + 72,
            h * (9.8 - 0.78 * j),
            6.3 + 0.18 * j,
            0.21,
            0.4,
            0.28,
          );
      }
      for (const [i, k] of ["green", "ivory", "saffron"].entries())
        put(k, d + 72, 0, 7.96 + i * 0.61, 22, 0.62, 1.5);
    }
  }
  for (let d = 25; d < t.len; d += 330) {
    const side = d % 660 === 25 ? 1 : -1;
    for (let row = 0; row < 3; row++) {
      const x = side * (11.9 + row * 1.44),
        base = 0.59 + row * 0.79;
      put("steel", d, x, base - 1.4, 1.55, 2.8, 14);
      for (let j = 0; j < 13; j++) {
        const z = d + j - 6;
        const y = base + 0.9 + random() * 0.22;
        const shirt = [
          "snow",
          "saffron",
          "turquoise",
          "crimson",
          "green",
          "yellow",
        ][Math.floor(random() * 6)];
        const round = (
          key: string,
          depth: number,
          offset: number,
          level: number,
          w: number,
          height: number,
          l: number,
        ) => {
          const group = "round-" + key;
          palette[group] = palette[key];
          put(group, depth, x + offset, level, w, height, l);
        };
        for (const k of [-1, 1]) {
          round("black", z + 0.11 * k, 0, base + 0.35, 0.25, 0.96, 0.204);
          const raised = random() > 0.51;
          round(
            shirt,
            z + 0.254 * k,
            0,
            y + (raised ? 0.26 : -0.09),
            0.185,
            0.59,
            0.183,
          );
          round(
            "skin",
            z + 0.3 * k,
            -side * 0.04,
            y + (raised ? 0.58 : -0.34),
            0.14,
            0.4,
            0.14,
          );
        }
        round(shirt, z, 0, y, 0.45, 0.84, 0.49);
        round("skin", z, 0, y + 0.54, 0.29, 0.37, 0.28);
        round("black", z, side * 0.032, y + 0.66, 0.31, 0.21, 0.31);
      }
    }
  }
  if (t.id === 6)
    for (let d = 35; d < t.len; d += 195) {
      for (let j = 0; j < 4; j++) {
        const x = -(11.7 + j * 1.31);
        put("black", d + j, x, 0.67, 0.99, 1.68, 1.01);
        put("ivory", d + j - 0.49, x, 0.61, 0.76, 1.12, 0.22);
        put("saffron", d + j - 0.6, x, 1.17, 0.39, 0.16, 0.42);
        for (const a of [-1, 1]) {
          put("ivory", d + j - 0.53, x + a * 0.22, 1.33, 0.11, 0.1, 0.13);
          put("black", d + j, x + a * 0.57, 0.66, 0.19, 0.72, 0.51);
        }
      }
    }
  return { palette, panels };
}

// Lightweight articulated wings, with a longer segmented body on dragons.
export function wildlife(s: Scene, t: Track, mat: Material) {
  const dragon = t.id >= 6;
  const skin = mat(dragon ? (t.id === 7 ? "#2d182f" : "#345697") : "#16182b");
  const membrane = mat(
    dragon ? (t.id === 7 ? "#f4310a" : "#61eeff") : "#232638",
    dragon ? 0.43 : 0,
  );
  const eye = mat("#ffe28a", 1.5);
  const born = performance.now() * 0.001;
  const flyers = Array.from({ length: dragon ? 1 : 5 }, (_, i) => {
    const root = new TransformNode("flight", s);
    const part = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      l: number,
      m = skin,
    ) => {
      const a = M.CreatePolyhedron("scale", { type: 2, size: 0.55 }, s);
      a.parent = root;
      a.layerMask = 1;
      a.material = m;
      a.position.set(x, y, z);
      a.scaling.set(w, h, l);
      return a;
    };
    part(0, 0, 0, 0.68, 0.58, 2.13);
    if (dragon) {
      for (let n = 0; n < 7; n++)
        part(
          0.16 * Math.sin(n),
          0.1 * n,
          -1 - n * 0.5,
          0.47 - 0.05 * n,
          0.45 - n * 0.048,
          1,
        );
      part(0, 0.27, 1.14, 0.45, 0.48, 1.12);
      part(0, 0.48, 1.84, 0.57, 0.35, 0.91);
      for (const h of [-1, 1]) {
        part(0.235 * h, 0.54, 1.99, 0.111, 0.15, 0.18, eye);
        part(0.2 * h, 0.76, 1.59, 0.1, 0.19, 0.81).rotation.x = 0.66;
        part(0.26 * h, -0.34, -0.4, 0.17, 0.56, 0.42);
      }
    }
    const wings = [-1, 1].map((sign) => {
      const wing = new Mesh("wing", s);
      wing.parent = root;
      wing.layerMask = 1;
      const data = new VertexData();
      data.positions = [
        0, 0, 0.66, 1.4, 0.38, 1, 3.36, 0.03, -0.6, 1.98, 0.09, -0.43, 1.68, 0,
        -1.1, 1, 0.04, -0.62, 0.7, 0, -1.43, 0, 0, -0.76,
      ];
      data.indices = dragon
        ? [0, 1, 3, 1, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]
        : [0, 1, 3, 1, 2, 3, 0, 3, 7];
      data.normals = [];
      VertexData.ComputeNormals(data.positions, data.indices, data.normals);
      data.applyToMesh(wing);
      wing.material = membrane;
      wing.scaling.x = sign;
      return wing;
    });
    root.scaling.setAll(dragon ? 3.65 : 0.57);
    return { root, wings, i };
  });
  return (d: number, time: number) => {
    for (const { root, wings, i } of flyers) {
      const span = dragon ? 440 : 300;
      const progress = (time - born) * 8;
      const z =
        Math.round((d - 110 + progress) / span) * span + 110 - progress + i * 4;
      const u = time * (dragon ? 2.4 : 7) + i;
      const x = Math.sin(time * 0.47) * 13 + (i - 2) * (dragon ? 0 : 3.5);
      const p = t.pose(z, x);
      root.position.set(
        p.x,
        p.y + (dragon ? 14 : 9) + 1.35 * Math.sin(u * 0.5) + i * 0.53,
        p.z,
      );
      root.rotation.set(
        0,
        p.h + Math.PI - 0.52 * Math.cos(time * 0.47),
        0.16 * Math.sin(time),
      );
      wings.forEach(
        (w, k) => (w.rotation.z = (k ? 1 : -1) * (0.25 + 0.62 * Math.cos(u))),
      );
    }
  };
}

// Build one textured wedge mesh for the whole circuit. Sample each deck
// along the spline so it stays flush with hills and changes of direction.
export function jumps(s: Scene, t: Track, mat: Material) {
  const tex = new DynamicTexture("jump", { width: 256, height: 512 }, s, true);
  const c = tex.getContext();
  c.fillStyle = "#20223b";
  c.fillRect(0, 0, 256, 512);
  c.fillStyle = "#ffb815";
  for (const x of [0, 244]) c.fillRect(x, 0, 12, 512);
  for (let y = 0; y < 512; y += 128) {
    c.beginPath();
    c.moveTo(18, y + 77);
    c.lineTo(128, y + 5);
    c.lineTo(238, y + 77);
    c.lineTo(238, y + 118);
    c.lineTo(128, y + 47);
    c.lineTo(18, y + 118);
    c.fill();
  }
  tex.update();
  const positions: number[] = [],
    indices: number[] = [],
    uvs: number[] = [],
    normals: number[] = [];
  for (const r of t.ramps) {
    for (let z = 0; z <= jump.length; z += 2) {
      const j = positions.length / 3;
      for (const side of [-1, 1]) {
        const a = t.pose(r.d + z, r.x + side * jump.halfWidth);
        positions.push(a.x, a.y + 0.064 + z * jump.slope, a.z, a.x, a.y, a.z);
        uvs.push((side + 1) * 0.5, z / jump.length, 0.01, z / jump.length);
      }
      if (z)
        indices.push(
          j - 4,
          j,
          j - 2,
          j - 2,
          j,
          j + 2,
          j - 4,
          j - 3,
          j,
          j - 3,
          j + 1,
          j,
          j - 2,
          j + 2,
          j - 1,
          j - 1,
          j + 2,
          j + 3,
        );
      if (z === jump.length) indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
    }
  }
  const m = new Mesh("jumps", s),
    v = new VertexData();
  VertexData.ComputeNormals(positions, indices, normals);
  v.positions = positions;
  v.indices = indices;
  v.uvs = uvs;
  v.normals = normals;
  v.applyToMesh(m);
  const paint = mat("#000000");
  paint.disableLighting = true;
  paint.emissiveTexture = tex;
  m.material = paint;
  m.freezeWorldMatrix();
}

export function marque(
  s: Scene,
  car: number,
  body: TransformNode,
  mat: Material,
) {
  const tex = new DynamicTexture("marque", 256, s, true);
  const c = tex.getContext();
  const circle = (r: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(128, 128, r, 0, Math.PI * 2);
    c.fill();
  };
  if (car === 8) {
    ["#ff790f", "#fff", "#0d9a57"].forEach((color, i) => {
      c.fillStyle = color;
      c.fillRect(0, 8 + i * 80, 256, 80);
    });
    c.fillStyle = "#172777";
    c.font = "900 64px sans-serif";
    c.fillText("TURBO", 10, 151);
  } else if (car === 10) {
    circle(126, "#ccd5e5");
    circle(118, "#0f1221");
    circle(83, "#fff");
    c.fillStyle = "#147aca";
    for (const a of [0, Math.PI]) {
      c.beginPath();
      c.moveTo(128, 128);
      c.arc(128, 128, 80, a, a + Math.PI / 2);
      c.fill();
    }
    c.fillStyle = "#fff";
    c.font = "bold 28px sans-serif";
    c.fillText("B M W", 84, 42);
  } else {
    c.beginPath();
    c.moveTo(16, 20);
    c.quadraticCurveTo(128, -4, 240, 20);
    c.quadraticCurveTo(238, 182, 128, 243);
    c.quadraticCurveTo(18, 182, 16, 20);
    c.fillStyle = "#191625";
    c.fill();
    c.lineWidth = 12;
    c.strokeStyle = "#ffce54";
    c.stroke();
    c.clip();
    c.fillStyle = "#ffce54";
    c.font = "bold 26px sans-serif";
    if (car === 11) {
      c.fillText("PORSCHE", 61, 53);
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i % 2 ? "#e83126" : "#ffce54";
        c.fillRect(24, 67 + i * 27, 209, 16);
      }
      circle(53, "#251922");
      c.fillStyle = "#ffce54";
      c.font = "bold 64px sans-serif";
      c.fillText("P", 106, 151);
    } else {
      c.fillText("LAMBORGHINI", 36, 54);
      c.beginPath();
      c.moveTo(45, 71);
      for (const [x, y] of [
        [93, 107],
        [165, 107],
        [211, 71],
        [188, 120],
        [162, 137],
        [150, 184],
        [113, 184],
        [94, 137],
        [68, 120],
      ])
        c.lineTo(x, y);
      c.fill();
    }
  }
  tex.update();
  tex.hasAlpha = true;
  const m = mat("#ffffff", 0.15);
  m.diffuseTexture = tex;
  m.useAlphaFromDiffuseTexture = true;
  const a = M.CreatePlane(
    "emblem",
    { width: car === 8 ? 0.65 : 0.19, height: car === 8 ? 0.27 : 0.19 },
    s,
  );
  a.parent = body;
  a.material = m;
  a.position.set(
    0,
    car === 8 ? 1.52 : vehicleSpecs[car].deck - 0.1,
    car === 8 ? -1.8 : -vehicleSpecs[car].halfLength - 0.05,
  );
}
