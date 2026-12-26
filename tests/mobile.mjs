import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 390, height: 844 },
});
page.setDefaultTimeout(45000);
page.on("pageerror", (e) => console.error(e));
const tap = (a) => page.tap("[data-a=" + a + "]");
const client = await page.context().newCDPSession(page);
const point = async (key, id) => {
  const box = await page.locator("[data-drive=" + key + "]").boundingBox();
  return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const touch = (type, ...touchPoints) =>
  client.send("Input.dispatchTouchEvent", { type, touchPoints });
try {
  await page.addInitScript(
    () =>
      (localStorage.apex = JSON.stringify({
        cap: 10,
        scale: 0.5,
        shadows: false,
      })),
  );
  await page.goto(process.env.TEST_URL || "http://localhost:2567");
  for (const a of ["menu", "mode1", "choose", "host", "ready", "start"])
    await tap(a);
  await page.waitForFunction(() => window.race?.get()?.phase === "race");
  console.log("race");
  const gas = await point("gas", 1),
    left = await point("left", 2);
  await touch("touchStart", gas, left);
  await page.waitForFunction(
    () => window.race.current().v > 0 && window.race.current().steer < -0.2,
  );
  await touch("touchEnd");
  await page.waitForFunction(() => Math.abs(window.race.current().steer) < 0.1);
  await page.evaluate(() => (window.race.current().slots = [2, 4, 6]));
  await page.tap("[data-drive=aim]");
  await page.tap("[data-slot='2']");
  await page.waitForFunction(() => window.race.get().storms.length > 0);
  assert(
    await page.evaluate(
      () => window.race.get().storms[0].d < window.race.current().d,
    ),
  );
  console.log("rear cast");
  await tap("pause");
  await tap("settings");
  await tap("touchplus");
  await tap("touchplus");
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.apex).touch),
    "Wheel",
  );
  await tap("close");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForSelector(".wheel [data-drive=wheel]");
  const wheel = await point("wheel", 3);
  await touch("touchStart", wheel);
  await touch("touchMove", { ...wheel, x: wheel.x + 36 });
  await page.waitForFunction(() => window.race.current().steer > 0.4);
  await touch("touchCancel");
  await page.waitForFunction(() => Math.abs(window.race.current().steer) < 0.1);
  console.log(
    "touch steering, throttle, skills, wheel and cancellation passed",
  );
} finally {
  await browser.close();
}
