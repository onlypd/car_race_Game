import { chromium } from "playwright";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on("pageerror", (e) => console.log(e.stack));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 300));
  });
  await p.addInitScript(
    () => (localStorage.apex = JSON.stringify({ scale: 0.5, cap: 5 })),
  );
  await p.goto("http://localhost:2567");
  async function snap(n) {
    await p.waitForTimeout(450);
    await p.screenshot({ path: "/tmp/" + n + ".jpg", quality: 92 });
  }
  const click = (a) => p.click("[data-a=" + a + "]");
  await snap("title");
  await p.keyboard.press("Enter");
  await snap("menu");
  await click("mode1");
  await snap("garage");
  await click("choose");
  await snap("select");
  await click("lapsminus");
  await click("lapsminus");
  await click("host");
  await click("ready");
  await click("start");
  await p.waitForSelector(".hud", { timeout: 90000 });
  await p.keyboard.down("w");
  await snap("hud");
  await p.keyboard.press("Escape");
  await click("settings");
  await snap("settings");
  await click("setshadows");
  await click("setblur");
  await click("close");
  await snap("resume");
  console.log("resumed", await p.evaluate(() => window.race.get().phase));
} finally {
  await b.close();
}
