import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.stack));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.addInitScript(
    () => (localStorage.apex = JSON.stringify({ scale: 0.55, cap: 10 })),
  );
  await page.goto("http://localhost:2567");
  const click = (a) => page.click("[data-a=" + a + "]");
  for (const a of [
    "menu",
    "mode1",
    "prev",
    "prev",
    "prev",
    "prev",
    "prev",
    "choose",
    "prev",
    "prev",
    "prev",
    "host",
    "ready",
    "start",
  ])
    await click(a);
  await page.waitForSelector(".mirror b", { timeout: 90000 });
  await page.waitForFunction(() => window.race.get().phase === "race");
  if (process.env.CAPTURES)
    await page.screenshot({
      path: process.env.CAPTURES + "/mirror.jpg",
      quality: 95,
    });
  const { sample, trace } = await page.evaluate(async () => {
    // Stick drift must never swallow a held keyboard turn.
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [{ axes: [0.16], buttons: [] }],
    });
    const list = [];
    window.race.trace = [];
    const send = (code, down) =>
      document.dispatchEvent(
        new KeyboardEvent(down ? "keydown" : "keyup", { code, bubbles: true }),
      );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    send("KeyW", true);
    await wait(650);
    for (let i = 0; i < 10; i++) {
      const key = i % 2 ? "KeyD" : "KeyA";
      send(key, true);
      await wait(160);
      const { d, steer, v, car } = window.race.current();
      list.push({ d, steer, v, car });
      send(key, false);
    }
    send("KeyW", false);
    return { sample: list, trace: window.race.trace };
  });
  console.log(
    "Rendered distances",
    trace.map((d) => +d.toFixed(2)),
  );
  assert(trace.length >= 2 && trace.every((d, i) => !i || d >= trace[i - 1]));
  assert.equal(sample[0].car, 8);
  assert.equal(await page.evaluate(() => window.race.get().track), 5);
  assert(sample.every((p, i) => p.v > 0 && (!i || p.d > sample[i - 1].d)));
  assert(
    sample.some((p) => p.steer < -0.1) && sample.some((p) => p.steer > 0.1),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Mumbai, rickshaw, alternating W+A / W+D. Forward distances (m)",
    sample.map((p) => +p.d.toFixed(2)),
  );
} finally {
  await browser.close();
}
