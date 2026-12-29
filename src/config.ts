export const presets = ["Low", "Medium", "High", "Ultra", "Custom"];
export function quality(i: number) {
  return {
    preset: i,
    scale: [0.6, 0.85, 1, 1.2][i],
    shadows: i > 0,
    skyShader: i > 0,
    godRays: i > 1,
    reflections: i > 0,
    textures: i > 0,
    particles: i > 0,
    bloom: i > 1,
    blur: i > 2,
  };
}
const saved = JSON.parse(localStorage.apex || "{}");
export const settings = {
  ...quality([0, 1, 2, 3].includes(saved?.preset) ? saved.preset : 1),
  touch: "Auto",
  shake: true,
  nearMiss: true,
  rumble: true,
  cap: 60,
  fps: false,
  adaptive: matchMedia("(pointer: fine)").matches,
  master: 0.74,
  music: 0.49,
  engine: 0.64,
  effects: 0.7,
  ...saved,
} as ReturnType<typeof quality> & {
  touch: string;
  shake: boolean;
  nearMiss: boolean;
  rumble: boolean;
  cap: number;
  fps: boolean;
  adaptive: boolean;
  master: number;
  music: number;
  engine: number;
  effects: number;
};
export function save() {
  localStorage.apex = JSON.stringify(settings);
}
