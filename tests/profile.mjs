import { chromium } from "playwright";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on("pageerror", (e) => console.log(e.stack));
  await p.goto("http://localhost:2567");
  await p.waitForTimeout(800);
  const size = () =>
    p.evaluate(() =>
      [
        performance.getEntriesByType("navigation")[0],
        ...performance.getEntriesByType("resource"),
      ].reduce((a, e) => a + e.encodedBodySize, 0),
    );
  let initial = await size();
  console.log({ initial });
  for (let a of ["menu", "mode0", "choose", "host", "ready", "start"])
    await p.click("[data-a=" + a + "]");
  await p.keyboard.down("w");
  await p.waitForSelector(".hud", { timeout: 180000 });
  const info = await p.evaluate(() => {
    let c = document.querySelector("canvas"),
      gl = c.getContext("webgl2");
    return [
      c.width,
      c.height,
      gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      ),
      window.race.get().drivers.length,
    ];
  });
  console.log(info, "after title bytes", (await size()) - initial);
  await p.waitForFunction(() => window.race.frames.length >= 26, null, {
    timeout: 300000,
    polling: 1000,
  });
  const times = await p.evaluate(() => window.race.frames.slice(1, 26));
  times.sort((a, b) => a - b);
  console.log(
    times,
    1000 / times[Math.floor(times.length * 0.5)],
    times[Math.ceil(times.length * 0.95) - 1],
  );
  await p.screenshot({ path: "/tmp/busy.jpg", timeout: 90000 });
} finally {
  await b.close();
}
