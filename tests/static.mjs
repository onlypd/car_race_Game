import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 800, height: 480 } });
  const bad = [];
  p.on("pageerror", (e) => bad.push(e.message));
  p.on("request", (r) => {
    if (r.url().includes("/matchmake/")) bad.push(r.url());
  });
  await p.route("**/health", (route) => route.fulfill({ status: 404 }));
  await p.addInitScript(
    () => (localStorage.apex = JSON.stringify({ scale: 0.5, cap: 10 })),
  );
  for (const mode of [2, 0, 1]) {
    await p.goto(process.env.GAME_URL || "http://localhost:2567");
    for (const a of ["menu", "mode" + mode, "choose", "host"])
      await p.click("[data-a=" + a + "]");
    if (mode === 2) {
      await p.getByText("Multiplayer offline").waitFor();
      continue;
    }
    await p.click("[data-a=ready]");
    await p.click("[data-a=start]");
    await p.waitForSelector(".hud", { timeout: 90000 });
    await p.keyboard.down("w");
    await p.waitForFunction(
      () => +document.querySelector(".speed strong")?.textContent > 5,
      null,
      { timeout: 60000 },
    );
    await p.keyboard.up("w");
    assert.equal(await p.locator(".board>div").count(), mode ? 1 : 8);
    console.log("Local race moving", mode);
  }
  assert.deepEqual(bad, []);
} finally {
  await browser.close();
}
