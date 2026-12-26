import { colors } from "./shared";
export const icon = (n: string) =>
  '<i style="--icon:url(/i/' + n + '.svg)"></i>';

// The same artwork is rasterised onto the pickups and shown in the HUD.
export const glyphs = [
  "M57 12 23 56H46L37 85 78 39H54L70 12Z M20 31H36L30 39H13Z M23 63H39L33 71H16Z",
  "M50 12 82 25V45Q81 70 50 87Q19 70 18 45V25ZM50 24 29 32V45Q29 62 50 74Q71 62 71 45V32ZM50 31 65 37V45Q65 56 50 66Z",
  "M16 70 34 43 42 57ZM29 78 46 60 58 66ZM20 45 34 28 49 24 40 35ZM40 44Q58 13 83 16Q87 43 55 60ZM58 33A6 6 0 1 0 70 33A6 6 0 1 0 58 33ZM55 74 66 60 77 51 72 65Z",
  "M50 12C43 26 26 42 26 54A24 24 0 0 0 74 54C74 42 57 26 50 12ZM34 52Q34 70 53 70V64Q41 64 41 52ZM16 66Q24 80 50 81Q76 80 84 66L89 72Q78 87 50 88Q22 87 11 72Z",
  "M39 16H61V39H84V61H61V84H39V61H16V39H39Z",
  "M14 22H33L54 50 33 78H14L35 50ZM45 22H64L85 50 64 78H45L66 50Z",
  "M20 56C4 50 9 27 27 28C32 5 67 4 71 30C94 23 101 54 80 56H64L76 38H39L26 56ZM45 44H67L52 60H66L31 95L41 69H29Z",
  "M10 64 50 13 90 64 70 64 50 41 30 64Z M22 74H78V86H22Z",
  "M8 35H31V14L59 50 31 86V65H8Z M50 14H68L94 50 68 86H50L76 50Z",
];
export const emblems = glyphs.map(
  (d, i) =>
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 100 100"><path fill="${colors[i]}" fill-rule="evenodd" d="${d}"/></svg>`,
    ),
);
export const badge = (i: number) =>
  `<img class="emblem" alt="" src="${emblems[i]}">`;
