import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import plans from "../src/circuits.json";
import { routes, circuit } from "../src/shared";
for (const [id, name] of routes.entries()) {
  const plan = plans[id] as Record<string, number[][]>;
  const track = circuit(id);
  const raw = readFileSync("public/circuits/" + id + ".glb");
  assert.equal(raw.toString("ascii", 0, 4), "glTF");
  const end = 20 + raw.readUInt32LE(12);
  const doc = JSON.parse(raw.toString("utf8", 20, end));
  const samples = track.path.map((_, d) => ({
    ...track.pose(d),
    ...track.bounds(d),
  }));
  const bad = new Set<string>();
  for (const mesh of doc.meshes) {
    const kind = mesh.name.split("_")[0],
      placements = plan[kind];
    assert(placements.length > 0);
    const prim = mesh.primitives[0];
    assert(prim.attributes.COLOR_0 != null);
    const pos = doc.accessors[prim.attributes.POSITION],
      view = doc.bufferViews[pos.bufferView];
    const offset = end + 8 + (pos.byteOffset || 0) + (view.byteOffset || 0);
    const verts = new Float32Array(
      raw.buffer,
      raw.byteOffset + offset,
      pos.count * 3,
    );
    for (const [d, x, size] of placements) {
      const axis = track.pose(d, x),
        c = Math.cos(axis.h),
        s = Math.sin(axis.h),
        k = x < 0 ? -size : size;
      const nearby = samples.filter(
        (p) => (axis.x - p.x) ** 2 + (axis.z - p.z) ** 2 < 65 ** 2,
      );
      for (let i = 0; i < verts.length; i += 3) {
        const vx = axis.x + k * (verts[i] * c + verts[i + 2] * s),
          vz = axis.z + k * (verts[i + 2] * c - verts[i] * s),
          vy = axis.y + verts[i + 1] * size;
        for (const p of nearby) {
          if (vy - p.y > 4.5 || vy - p.y < -0.3) continue;
          const dx = vx - p.x,
            dz = vz - p.z;
          if (Math.abs(dx) > 20 || Math.abs(dz) > 20) continue;
          const lateral = dx * Math.cos(p.h) - dz * Math.sin(p.h);
          if (
            lateral > p.left - 1 &&
            lateral < p.right + 1 &&
            Math.abs(dx * Math.sin(p.h) + dz * Math.cos(p.h)) < 0.65
          ) {
            bad.add([kind, d, x].join(":"));
            break;
          }
        }
      }
    }
  }
  console.log(name, [...bad].slice(0, 12));
  if (bad.size) process.exitCode = 1;
}
