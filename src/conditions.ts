import { clamp, mod } from "./shared";

// Race time keeps the front in sync across spectators and multiplayer clients.
export function conditions(
  id: number,
  time: number,
  distance: number,
  length: number,
) {
  const d = mod(distance, length);
  const progress = ((time + id * 4) * Math.PI) / 35;
  const front = clamp((0.36 - Math.cos(progress)) * 0.92, 0, 1);
  const start = tunnels[id];
  const tunnel = start
    ? clamp(Math.min(d - start, start + 220 - d) / 12, 0, 1)
    : 0;
  const storm = front * (1 - tunnel);
  const rain = [0, 1, 3, 4, 5, 8].includes(id)
    ? id === 1
      ? 0.24 * (1 - tunnel) + storm * 0.76
      : storm
    : 0;
  return {
    front,
    tunnel,
    rain,
    label:
      tunnel > 0.5
        ? "Tunnel"
        : front > 0.55
          ? [
              "Squall",
              "Downpour",
              "Sandstorm",
              "Mountain rain",
              "Downpour",
              "Monsoon",
              "Blizzard",
              "Ash storm",
              "Showers",
            ][id]
          : [
              "Sunset",
              "Drizzle",
              "Dry heat",
              "Dawn",
              "Twilight",
              "Clear",
              "Frost",
              "Ashfall",
              "Clear",
            ][id],
  };
}
export const tunnels = [1540, 2640, 3420, 2800, 3680, 3100, 1980, 2420, 0];
