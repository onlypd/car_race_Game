import { chromium } from "playwright";
import assert from "node:assert/strict";
import { racer } from "../src/shared";
import { Combat } from "../src/combat";

const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1120, height: 630 },
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.addInitScript(
    () =>
      (localStorage.apex = JSON.stringify({
        scale: 1,
        bloom: true,
        adaptive: true,
      })),
  );
  await page.goto("http://localhost:2567");
  await page.evaluate(() => (window as any).race.preview(0));
  const p = racer("a", "Me", 0, 0);
  p.x = 0;
  p.d = 82;
  for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
    const c = new Combat();
    p.hit = p.roll = 0;
    p.slots = [n, 7, 8];
    p.cd = p.heal = p.shield = p.boost = p.charge = 0;
    c.use(p, 0);
    if (n === 2) c.step([p], 5500, 0.045);
    if (n === 6) c.step([p], 5500, 0.6);
    if (n === 3) c.step([p], 5500, 0.33);
    if (n === 4) {
      c.emit({ x: 1, d: 88 }, "hit", 2);
      p.roll = 0.15;
      p.hit = 0.42;
      p.contacts++;
      p.impact = 12;
    }
    const state = { phase: "race", ...c, drivers: [p], drops: [] };
    await page.evaluate(
      async ({ state, n }) => {
        const w = (window as any).prevWorld;
        for (let i = 0; i < 5; i++) {
          w.render(state, 0.033, n === 3);
          state.bursts = [];
          await w.ready();
        }
      },
      { state, n },
    );
    if (process.env.CAPTURES)
      await page.screenshot({
        path: process.env.CAPTURES + "/item" + n + ".jpg",
        quality: 94,
      });
  }
  const levels = await page.evaluate(() => {
    const w = (window as any).prevWorld;
    const result = [];
    for (const [ms, n] of [
      [40, 1],
      [40, 11],
      [40, 96],
      [16, 180],
      [16, 1800],
    ]) {
      for (let i = 0; i < n; i++) w.frameTime(ms);
      result.push(w.scale());
    }
    return result;
  });
  assert.deepEqual(levels, [1, 0.9, 0.5, 0.55, 1]);
  assert.deepEqual(errors, []);
  console.log(
    "Rendered all nine items with mirror, including a rear-view Slick and an impact",
  );
} finally {
  await browser.close();
}
