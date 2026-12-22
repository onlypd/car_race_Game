import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
});
const url = "http://localhost:2567";
try {
  const pages = await Promise.all(
    [0, 1].map(async (i) => {
      let p = await b.newPage({ viewport: { width: 512, height: 320 } });
      p.on("pageerror", (e) => console.log(i, e.stack));
      p.on("console", (m) => {
        if (["error", "warning"].includes(m.type()))
          console.log(i, m.text().slice(0, 180));
      });
      await p.addInitScript(
        () =>
          (localStorage.apex = JSON.stringify({
            scale: 0.5,
            cap: 2,
            bloom: false,
          })),
      );
      await p.goto(url);
      await p.waitForFunction(() => window.race);
      return p;
    }),
  );
  let code = "";
  for (let [i, p] of pages.entries()) {
    await p.evaluate(
      ([i, k]) => window.race.connect("Test" + i, i, k),
      [i, code],
    );
    await p.waitForFunction(() => window.race.get()?.drivers.length);
    code = await p.evaluate(() => window.race.code());
    console.log("joined", code);
  }
  const all = (fn) => Promise.all(pages.map(fn)),
    state = (p) => p.evaluate(() => window.race.get());
  for (let n = 0; n < (+process.env.ROUNDS || 1); n++) {
    if (n) await pages[0].click("[data-a=start]");
    await all((p) =>
      p.waitForFunction(() => window.race.get()?.phase === "lobby"),
    );
    await all((p) => p.click("[data-a=ready]"));
    await pages[0].waitForFunction(() =>
      window.race.get().drivers.every((p) => p.ready),
    );
    await pages[0].click("[data-a=start]");
    await all((p) =>
      p.waitForFunction(
        () =>
          window.race.get()?.phase === "countdown" ||
          window.race.get()?.phase === "race",
        null,
        { timeout: 90000 },
      ),
    );
    console.log("grid");
    await all((p) => p.keyboard.up("w"));
    await all((p) => p.keyboard.down("w"));
    await all((p) =>
      p.waitForFunction(
        () => window.race.get().drivers[0].slots.includes(0),
        null,
        { polling: 100, timeout: 60000 },
      ),
    );
    console.log("claimed");
    await pages[0].keyboard.press("q");
    if (process.env.REJOIN && !n) {
      await pages[1].evaluate(() => window.race.drop());
      await pages[0].waitForFunction(
        () => !window.race.get().drivers[1].online,
        null,
        { polling: 50 },
      );
      await pages[0].waitForFunction(() => window.race.get().drivers[1].online);
      console.log("rejoined");
    }
    await all((p) =>
      p.waitForFunction(() => window.race.get().phase === "results", null, {
        timeout: 200000,
      }),
    );
    let [a, c] = await all(state);
    assert.deepEqual(a.drivers, c.drivers);
    assert.equal(a.drivers.find((d) => d.name === "Test0").uses, 1);
    assert(a.drivers.every((d) => d.lap === 1 && d.gate === 20 && d.finish));
    console.log(
      "results",
      a.drivers.map((d) => [d.name, d.finish, d.uses]),
    );
  }
} finally {
  await b.close();
}
