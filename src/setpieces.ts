import {
  C,
  M,
  Mesh,
  Scene,
  StandardMaterial,
  TransformNode,
  V,
} from "./babylon";
import { clamp, gapOnTrack, Track } from "./shared";
import { tunnels } from "./conditions";
import { settings } from "./config";

type Palette = (hex: string, glow?: number) => StandardMaterial;
type Point = (d: number, x?: number, y?: number) => V;
export const arenaMaps = [0, 2, 5, 7];
export const arenaD = 390;

export function tunnel(s: Scene, t: Track, xyz: Point, mat: Palette) {
  const start = tunnels[t.id];
  if (!start) return;
  const concrete = mat("#273243"),
    rib = mat("#4c6274"),
    amber = mat("#ff6324", 1.45),
    lamp = mat("#acffff", 1.45);
  const section = (d: number, a: number, r = 10.55) =>
    xyz(d, r * Math.sin(a), 2.15 + r * 0.84 * Math.cos(a));
  function panel(rows: V[][], material: StandardMaterial) {
    const shell = M.CreateRibbon(
      "underpass",
      { pathArray: rows, sideOrientation: Mesh.DOUBLESIDE },
      s,
    );
    shell.material = material;
    shell.receiveShadows = true;
    shell.isPickable = false;
    shell.freezeWorldMatrix();
  }
  const distances = Array.from({ length: 56 }, (_, i) => start + 4 * i);
  const arch = (d: number, r: number) => [
    xyz(d, -r, -1),
    ...Array.from({ length: 21 }, (_, i) =>
      section(d, Math.PI * (i / 20 - 0.5), r),
    ),
    xyz(d, r, -1),
  ];
  panel(
    distances.map((d) => arch(d, 10.6)),
    concrete,
  );
  for (const side of [-1, 1]) {
    panel(
      distances.map((d) => [
        xyz(d, 10.32 * side, 1.55),
        xyz(d, 10.32 * side, 1.84),
      ]),
      amber,
    );
    panel(
      distances.map((d) => [
        section(d, 0.51 * side, 10.32),
        section(d, 0.55 * side, 10.32),
      ]),
      lamp,
    );
  }
  for (let d = start; d <= start + 220; d += 20) {
    panel([arch(d, 10.42), arch(d + 0.85, 10.42)], rib);
    if (d === start || d === start + 220) {
      panel([arch(d, 10.36), arch(d, 12.6)], rib);
      panel([arch(d - 0.05, 10.48), arch(d - 0.05, 10.8)], amber);
    }
  }
}

// Two original creatures: a plated, six-eyed grazer and a silver-maned
// mountain ape. Bake rigid anatomy into one mesh per moving joint.
export function clash(s: Scene, t: Track, xyz: Point, mat: Palette) {
  if (!arenaMaps.includes(t.id)) return () => 0;
  const group = (parent: TransformNode | null, x = 0, y = 0, z = 0) => {
    const node = new TransformNode("joint", s);
    node.parent = parent;
    node.position.set(x, y, z);
    return node;
  };
  const world = group(null);
  world.position = xyz(arenaD, 74, -3);
  world.rotation.y = t.pose(arenaD).h - 0.26;
  const basalt = mat("#243843"),
    jade = mat("#387668"),
    shell = mat("#172336"),
    fur = mat("#382533"),
    mane = mat("#928080"),
    skin = mat("#473941"),
    tooth = mat("#efd7a1"),
    flame = mat("#ff6115", 1.5),
    cyan = mat("#28f4cc", 1.3),
    stone = mat("#545566"),
    steel = mat("#263349");
  const parts = new Map<TransformNode, Mesh[]>();
  function piece(
    j: TransformNode,
    m: StandardMaterial,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    angle = 0,
    kind = "ball",
  ) {
    const mesh =
      kind === "horn"
        ? M.CreateCylinder(
            "horn",
            {
              diameterTop: 0.03,
              diameterBottom: 1,
              height: 1,
              tessellation: 10,
            },
            s,
          )
        : kind === "box"
          ? M.CreateBox("block", { size: 1 }, s)
          : M.CreateSphere("muscle", { diameter: 1, segments: 12 }, s);
    mesh.position.set(x, y, z);
    mesh.scaling.set(w, h, l);
    mesh.rotation.z = angle;
    mesh.material = m;
    if (!parts.has(j)) parts.set(j, []);
    parts.get(j)!.push(mesh);
    return mesh;
  }
  const shelf = group(world);
  piece(shelf, basalt, 0, -13, 0, 111, 28, 84);
  piece(shelf, steel, 0, -3, 0, 92, 6, 59, 0, "box");
  for (let i = 0; i < 15; i++) {
    const theta = (2 * Math.PI * i) / 15;
    piece(
      shelf,
      i % 2 ? shell : basalt,
      47 * Math.cos(theta),
      -7,
      30 * Math.sin(theta),
      16,
      18,
      17,
      theta,
    );
  }
  const fighters = [true, false].map((ape) => {
    const side = ape ? 1 : -1,
      body = ape ? fur : basalt,
      accent = ape ? flame : cyan;
    const hips = group(world, -side * 22, 0, ape ? 1 : -1);
    hips.scaling.x = side;
    const chest = group(hips, 0, 21);
    const head = group(chest, 6, 23, 0);
    piece(chest, body, 0, 6, 0, 16, 24, 20, -0.24);
    piece(chest, body, 2, 14, 0, 20, 20, ape ? 32 : 25, -0.23);
    piece(chest, ape ? skin : jade, 9, 12, 0, 7, 17, 19, -0.2);
    piece(head, body, -2, 0, 0, 15, 16, 16);
    piece(head, ape ? skin : jade, 5, -2, 0, ape ? 9 : 16, 8, 13);
    piece(head, shell, 6, -4, 0, 10, 3, 11);
    piece(head, body, 5, -6, 0, 12, 4, 12, 0.08);
    piece(head, shell, ape ? 9 : 12, -0.6, 0, 4, 3, 9);
    for (const z of [-1, 1]) {
      piece(hips, body, -z * 3, 15, 6 * z, 11, 19, 10, 0.24 * z);
      piece(hips, body, -z * 5, 6, 7 * z, 8, 16, 8, -0.2 * z);
      piece(hips, skin, 3 - z * 5, 1, 7 * z, 15, 5, 9);
      for (let k = 0; k < 3; k++)
        piece(
          hips,
          tooth,
          10 - z * 5,
          1,
          7 * z + k * 2 - 2,
          2,
          5,
          2,
          -1.45,
          "horn",
        );
      piece(head, body, 4, 3, 5 * z, 8, 4, 6, -0.22);
      piece(head, accent, 5, 1.5, 7.4 * z, 3.5, 1.35, 2, 0.18);
      piece(head, tooth, 9, -4, 4.5 * z, 1.4, 3.4, 1.4, 0.15, "horn");
      if (ape) {
        for (let k = 0; k < 6; k++)
          piece(
            head,
            mane,
            -6 + k * 1.7,
            -1 - k * 0.48,
            6 * z,
            5,
            12 - k * 0.65,
            5,
            2.7,
            "horn",
          );
        piece(head, skin, -5, 0.6, 7 * z, 5, 5, 3);
        for (let k = 0; k < 5; k++)
          piece(chest, mane, -5 + k * 2, 18, 12 * z, 8, 12, 7, 0.35);
      } else {
        for (let k = 1; k <= 2; k++)
          piece(head, accent, 5 - k * 2, 1.4 - k, 7 * z, 1.4, 1.4, 2);
        piece(head, tooth, 8, 5, 5 * z, 4, 15, 4, -0.95, "horn");
        piece(head, jade, -6, 5, 5 * z, 9, 18, 6, 0.65, "horn");
        for (let k = 0; k < 6; k++)
          piece(chest, jade, 0, 19 - k * 3.6, 10 * z, 13 - k, 6, 6, 0.38);
      }
    }
    if (!ape) {
      // Broad shell and a horizontal fan of spines, with a low, sweeping tail.
      piece(chest, shell, -7, 13, 0, 19, 27, 28, 0.3);
      for (let k = 0; k < 9; k++) {
        const a = k * 0.28;
        piece(
          chest,
          jade,
          -9 - 11 * Math.sin(a),
          13 + 12 * Math.cos(a),
          0,
          6,
          11,
          9,
          a,
          "horn",
        );
      }
      for (let k = 0; k < 8; k++)
        piece(
          hips,
          basalt,
          -6 - 4 * k,
          19 - 1.55 * k,
          1.7 * k,
          14 - k,
          13 - k,
          13 - k,
        );
    }
    const arms = [-1, 1].map((z) => {
      const shoulder = group(chest, 3, 15, z * 12);
      const elbow = group(shoulder, 0, -14);
      piece(shoulder, body, 0, -5, 0, 11, 21, 11);
      piece(shoulder, ape ? mane : jade, 0, 1, 0, 13, 10, 13);
      piece(elbow, body, 0, -6, 0, 10, 18, 10);
      piece(elbow, ape ? skin : jade, 0, -14, 0, 11, 10, 10);
      for (let k = 0; k < 4; k++) {
        piece(elbow, body, 2, -17, 2 * k - 3, 6, 5, 2.45);
        if (!ape)
          piece(elbow, tooth, 2, -20, 2 * k - 3, 2.4, 6, 2.4, 3.28, "horn");
      }
      piece(elbow, accent, 0, -9, 0, 10.6, 0.85, 10.6, 0, "box");
      return { shoulder, elbow, z };
    });
    return { ape, head, chest, arms };
  });
  const floors = Array.from({ length: 9 }, (_, i) => {
    const joint = group(world);
    piece(joint, stone, 0, 0, 0, 11, 3.8, 11, 0, "box");
    piece(joint, steel, 0, 1, 0, 11.15, 1.7, 11.15, 0, "box");
    piece(joint, flame, 0, 1.8, 0, 11.2, 0.18, 11.2, 0, "box");
    return joint;
  });
  const chunks = Array.from({ length: 24 }, (_, i) => {
    const joint = group(world);
    piece(
      joint,
      i % 4 ? stone : flame,
      0,
      0,
      0,
      1 + (i % 3),
      1 + (i % 2),
      1,
      0,
      "box",
    );
    return joint;
  });
  for (const [j, list] of parts) {
    for (const material of new Set(list.map((m) => m.material))) {
      const batch = list.filter((m) => m.material === material);
      const combined =
        batch.length === 1 ? batch[0] : Mesh.MergeMeshes(batch, true, true)!;
      combined.parent = j;
      combined.layerMask = 1;
      combined.isPickable = false;
    }
  }
  world.setEnabled(false);
  return (distance: number, time: number) => {
    const gap = gapOnTrack(arenaD - distance, t.len);
    const active = gap > -100 && gap < 570;
    if (world.isEnabled() !== active) world.setEnabled(active);
    if (!active) return 0;
    const lap = Math.floor((distance + 100) / t.len);
    const cycle = time * 2.2;
    const pulse = (v: number) => Math.pow(Math.max(0, Math.cos(v)), 4);
    for (const { ape, head, chest, arms } of fighters) {
      const phase = cycle + (ape ? 0 : Math.PI);
      const strike = pulse(phase),
        recoil = pulse(phase - Math.PI - 0.22);
      chest.rotation.z = -0.17 - strike * 0.28 + recoil * 0.36;
      chest.rotation.y = 0.18 * Math.sin(phase);
      head.rotation.z = 0.16 + recoil * 0.42;
      for (const { shoulder, elbow, z } of arms) {
        const punch = strike * (z === (ape ? -1 : 1) ? 1 : 0.2);
        shoulder.rotation.z = 0.13 + 0.97 * punch + 0.18 * Math.sin(phase + z);
        elbow.rotation.z = 1.64 - 1.1 * punch + 0.22 * Math.sin(phase);
      }
    }
    // Trigger one collapse per pass, holding rubble on the ground behind the car.
    const start = clamp((205 - gap) / 88, 0, 2);
    const strength = Math.sin(Math.min(1, start) * Math.PI);
    for (let i = 0; i < floors.length; i++) {
      const f = clamp(start - i * 0.044, 0, 1);
      floors[i].position.set(
        (i % 2 ? 1 : -1) * i * f,
        2 + 4 * i * (1 - f * f),
        -17 + f * i * 0.72,
      );
      floors[i].rotation.set(f * i * 0.15, f * i * 0.27, f * Math.sin(i));
    }
    for (let i = 0; i < chunks.length; i++) {
      const o = chunks[i],
        a = i * 2.4 + lap;
      o.setEnabled(start > 0 && start < 1.5 && settings.particles);
      o.position.set(
        18 * Math.cos(a) * start,
        Math.max(0.2, 20 + (10 + i) * start - 42 * start * start),
        -17 + 14 * Math.sin(a) * start,
      );
      o.rotation.set(a * start, start * i * 0.62, 0);
    }
    return (
      strength * 0.35 +
      Math.max(0, 1 - Math.abs(gap) / 220) * pulse(cycle * 2) * 0.22
    );
  };
}
