import { circuit, pilot, move, racer } from "../src/shared";
for (let i = 0; i < 5; i++) {
  let t = circuit(i),
    p = racer("", "", 0, 0),
    distance = 0,
    sharp = 0,
    walls = 0,
    x = 0;
  for (let j = 0; j < t.len; j++) {
    let a = t.pose(j),
      b = t.pose(j + 1);
    distance += Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    sharp = Math.max(sharp, Math.abs(t.bend(j)));
  }
  for (let n = 0; n < 10000; n++) {
    p.hit = Math.max(0, p.hit - 1 / 30);
    move(p, pilot(p, t), t, 1 / 30);
    if (p.hit === 0.55) walls++;
    x = Math.max(x, Math.abs(p.x));
    if (p.d >= t.len) {
      console.log({ i, distance, sharp, walls, x, time: (n + 1) / 30 });
      break;
    }
  }
}
