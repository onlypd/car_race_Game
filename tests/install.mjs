import { chromium, devices } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launchPersistentContext("", {
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const model of ["iPhone 13", "Pixel 5"]) {
    const page = await browser.newPage();
    await page.setViewportSize(devices[model].viewport);
    const client = await browser.newCDPSession(page);
    await client.send("Network.setUserAgentOverride", {
      userAgent: devices[model].userAgent,
    });
    await page.goto(process.env.TEST_URL || "http://localhost:5298/");
    const install = page.locator("[data-a=install]");
    await install.waitFor();
    const session = await page.context().newCDPSession(page);
    await session.send("Page.enable");
    const manifest = await session.send("Page.getAppManifest");
    assert.equal(manifest.errors.length, 0);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    assert.deepEqual(
      (await session.send("Page.getInstallabilityErrors")).installabilityErrors,
      [],
    );
    if (model.startsWith("iPhone")) {
      await install.click();
      await page.getByText(/Open this page in Safari/).waitFor();
      await page.click("[data-a=close]");
    } else {
      await page.evaluate(() =>
        window.dispatchEvent(
          Object.assign(new Event("beforeinstallprompt"), {
            prompt: async () => {},
            userChoice: Promise.resolve({ outcome: "accepted" }),
          }),
        ),
      );
      await install.click();
      await install.waitFor({ state: "detached" });
    }
    await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
    assert.equal(await install.count(), 0);
    await page.close();
  }
} finally {
  await browser.close();
}
