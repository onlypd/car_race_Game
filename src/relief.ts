import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Scene, Texture } from "./babylon";

// Periodic aggregate with larger patches of worn, smoother asphalt.
export function aggregate(n = 256) {
  const height = new Float32Array(n * n);
  let seed = 7153;
  const noise = () =>
    ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296;
  for (let scale = 4; scale <= n; scale *= 2) {
    const lattice = Float32Array.from({ length: scale * scale }, noise);
    const grid = (x: number, y: number) =>
      lattice[(y % scale) * scale + (x % scale)];
    for (let i = 0; i < n * n; i++) {
      const u = ((i % n) * scale) / n,
        v = (Math.floor(i / n) * scale) / n,
        x = Math.floor(u),
        y = Math.floor(v);
      const a = u - x,
        b = v - y;
      const row = (j: number) => grid(x, j) * (1 - a) + grid(x + 1, j) * a;
      height[i] +=
        (row(y) * (1 - b) + row(y + 1) * b - 0.5) * (scale === n ? 0.48 : 0.17);
    }
  }
  const h = (x: number, y: number) => height[((y + n) % n) * n + ((x + n) % n)];
  const normal = new Uint8ClampedArray(n * n * 4),
    gloss = normal.slice(),
    ao = normal.slice();
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      y = Math.floor(i / n),
      a = h(x - 1, y),
      b = h(x + 1, y),
      c = h(x, y - 1),
      d = h(x, y + 1);
    const dx = a - b,
      dy = c - d,
      k = 127 / Math.hypot(dx, dy, 1);
    const cavity = Math.max(0, (a + b + c + d) / 4 - height[i]);
    const roughness = Math.max(0.22, Math.min(0.96, 0.69 + height[i] * 0.66));
    normal.set([128 + dx * k, 128 + dy * k, 128 + k, 255], 4 * i);
    const shine = 255 * (1 - roughness);
    gloss.set(
      [10 + shine * 0.24, 11 + shine * 0.25, 13 + shine * 0.27, shine],
      4 * i,
    );
    ao.fill(255 - cavity * 135, 4 * i, 4 * i + 3);
    ao[i * 4 + 3] = 255;
  }
  return { normal, gloss, ao };
}
export function surfaceMaps(scene: Scene) {
  const maps = aggregate();
  const create = (data: Uint8ClampedArray) => {
    const tex = RawTexture.CreateRGBATexture(
      new Uint8Array(data.buffer),
      256,
      256,
      scene,
      true,
      false,
      Texture.TRILINEAR_SAMPLINGMODE,
    );
    tex.gammaSpace = false;
    return tex;
  };
  const normal = create(maps.normal);
  normal.level = 0.42;
  return { normal, gloss: create(maps.gloss), ao: create(maps.ao) };
}
