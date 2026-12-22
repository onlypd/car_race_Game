import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
});
try {
  const pages = await Promise.all(
    [0, 1].map(async (i) => {
      const p = await b.newPage({ viewport: { width: 800, height: 480 } });
      p.setDefaultTimeout(100000);
      p.on("pageerror", (e) => console.log(e.stack));
      await p.addInitScript(
        () => (localStorage.apex = JSON.stringify({ cap: 2, scale: 0.5 })),
      );
      await p.goto("http://localhost:2567");
      assert.equal(await p.evaluate(() => typeof window.race), "undefined");
      await p.keyboard.press("Enter");
      await p.click("[data-a=mode" + (2 + i) + "]");
      if (i) await p.click("[data-a=next]");
      await p.fill("#driver", "Driver" + i);
      await p.click("[data-a=choose]");
      return p;
    }),
  );
  const [a, c] = pages;
  await a.click("[data-a=lapsminus]");
  await a.click("[data-a=lapsminus]");
  await a.click("[data-a=host]");
  const code = await a.locator("[data-a=copy]").innerText();
  console.log("Room", code);
  await c.fill("#code", code);
  await c.click("[data-a=connect]");
  await Promise.all(pages.map((p) => p.click("[data-a=ready]")));
  await a.click("[data-a=start]");
  await Promise.all(pages.map((p) => p.keyboard.down("w")));
  await Promise.all(pages.map((p) => p.waitForSelector(".hud")));
  console.log("Racing");
  await a.keyboard.press("q");
  const results = await Promise.all(
    pages.map(async (p) => {
      await p.waitForSelector(".results");
      return p.locator(".entry").allInnerTexts();
    }),
  );
  assert.deepEqual(...results);
  console.log(results);
} finally {
  await b.close();
}
