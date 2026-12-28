import {
  Scene,
  V,
  C,
  M,
  Mesh,
  StandardMaterial,
  DynamicTexture,
  Texture,
  DirectionalLight,
} from "./babylon";
import { Track } from "./shared";

export const cascadeSites: number[][] = [
  [820, 2320, 3290],
  [],
  [1100, 4750],
  [145, 884, 1690, 3350, 4750],
  [],
  [1260, 2760],
  [145, 884, 1690, 3350, 4750],
  [980, 1910, 4220],
  [],
];
export function climate(
  s: Scene,
  t: Track,
  sun: DirectionalLight,
  water: Mesh,
  env: Texture,
  xyz: (d: number, x?: number, y?: number) => V,
) {
  const surface = water.material as StandardMaterial;
  const ripple = new DynamicTexture("ripples", 256, s, true);
  const c = ripple.getContext() as CanvasRenderingContext2D;
  const normal = c.createImageData(256, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x += 2) {
      const u = (Math.PI * x) / 128,
        v = (Math.PI * y) / 128;
      const a =
        128 +
        35 * Math.cos(u * 3 + Math.sin(v * 12)) +
        12 * Math.cos(9 * u + v * 35);
      const b =
        128 +
        45 * Math.sin(v * 23 + 3 * Math.sin(u * 2)) +
        15 * Math.cos(37 * v - u * 5);
      const i = (y * 256 + x) * 4;
      normal.data[i] = normal.data[i + 4] = a;
      normal.data[i + 1] = normal.data[i + 5] = b;
      normal.data[i + 2] = normal.data[i + 6] = 243;
      normal.data[i + 3] = normal.data[i + 7] = 255;
    }
  c.putImageData(normal, 0, 0);
  ripple.update();
  ripple.uScale = 180;
  ripple.vScale = 220;
  ripple.level = 0.45;
  const reflected = env.clone()!;
  reflected.level = 0.33;
  surface.bumpTexture = ripple;
  surface.reflectionTexture = reflected;
  surface.specularColor = C.White();
  surface.specularPower = 75;
  const glow = new DynamicTexture("haze", 256, s, true);
  const g = glow.getContext(),
    gradient = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [n, color] of [
    [0, "#ffffff"],
    [0.092, "#fffaec"],
    [0.11, "#ffcf82be"],
    [0.28, "#ffb77650"],
    [1, "#ff8f4000"],
  ] as const)
    gradient.addColorStop(n, color);
  g.fillStyle = gradient;
  g.fillRect(0, 0, 256, 256);
  glow.update();
  glow.hasAlpha = true;
  const disk = M.CreatePlane("sun", { size: 320 }, s);
  disk.infiniteDistance = true;
  disk.applyFog = false;
  disk.billboardMode = Mesh.BILLBOARDMODE_ALL;
  disk.position = new V(190, 115, 850);
  const light = new StandardMaterial("sun", s);
  light.emissiveTexture = light.opacityTexture = glow;
  light.disableLighting = true;
  disk.material = light;
  disk.setEnabled([0, 2, 3, 5, 7].includes(t.id));
  if (disk.isEnabled()) sun.direction = new V(-0.3, -0.74, -0.74).normalize();
  let stream: DynamicTexture | undefined;
  if (cascadeSites[t.id].length) {
    stream = new DynamicTexture("cascade", 256, s, true);
    const f = stream.getContext();
    f.fillStyle = t.id === 7 ? "#ff4c06" : "#63adcd";
    f.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      f.fillStyle =
        t.id === 7 ? "#ffbb4960" : i % 2 ? "#dcffff67" : "#f6ffff3f";
      f.fillRect(
        Math.random() * 256,
        Math.random() * 310 - 54,
        1 + Math.random() * 3,
        Math.random() * 54,
      );
    }
    stream.update();
    stream.uScale = 2;
    stream.vScale = 2;
    const falls = new StandardMaterial("falls", s);
    falls.diffuseTexture = stream;
    falls.emissiveColor =
      t.id === 7 ? new C(0.85, 0.16, 0.01) : new C(0.14, 0.27, 0.33);
    falls.backFaceCulling = false;
    const foam = new StandardMaterial("spray", s);
    foam.emissiveColor = new C(0.56, 0.8, 0.94);
    foam.alpha = 0.71;
    for (const d of cascadeSites[t.id]) {
      const cliff = M.CreateCylinder(
        "ledge",
        { height: 26, diameterTop: 22, diameterBottom: 29, tessellation: 48 },
        s,
      );
      cliff.position = xyz(d + 5, 28, 11);
      const stone = new StandardMaterial("basalt", s);
      stone.diffuseColor = C.FromHexString(t.id === 6 ? "#6594b1" : "#4c4e55");
      stone.specularColor = C.Black();
      cliff.material = stone;
      const sheet = M.CreateRibbon(
        "waterfall",
        {
          pathArray: Array.from({ length: 25 }, (_, j) =>
            Array.from({ length: 20 }, (_, i) =>
              xyz(
                d + (i - 10) * 0.57,
                26 - i * 0.55 - 4 * Math.sqrt(j / 24) + 0.28 * Math.cos(i),
                24 - (25 * j) / 24,
              ),
            ),
          ),
        },
        s,
      );
      sheet.material = falls;
      for (const dx of [-10, 10]) {
        const bank = M.CreateCylinder(
          "cascade crag",
          { diameterTop: 7, diameterBottom: 17, height: 36, tessellation: 9 },
          s,
        );
        bank.position = xyz(d + dx, dx < 0 ? 35 : 24, 12);
        bank.material = stone;
        bank.rotation.x = dx * 0.017;
      }
      for (let j = 0; j < 6; j++) {
        const puff = M.CreateSphere("foam", { diameter: 3.6, segments: 8 }, s);
        puff.position = xyz(d - 5 + j * 2, 22 - 1.98 * j, 0);
        puff.scaling.y = 0.5 + 0.2 * Math.sin(j);
        puff.material = foam;
      }
    }
  }
  return (now: number) => {
    ripple.uOffset = now * 0.018;
    ripple.vOffset = now * 0.046;
    if (stream) stream.vOffset = now * 0.83;
  };
}
