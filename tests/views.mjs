import { chromium } from "playwright";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 800, height: 450 } });
  p.on("pageerror", (e) => console.log(e.stack));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 300));
  });
  await p.goto("http://localhost:2567");
  for (let i of process.argv[2] || "01234") {
    await p.evaluate((i) => window.race.preview(+i), i);
    await p.waitForTimeout(400);
    await p.screenshot({
      path: "/tmp/view" + i + ".jpg",
      timeout: 90000,
      quality: 93,
    });
    console.log("view", i);
  }
} finally {
  await b.close();
}
