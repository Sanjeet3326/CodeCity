const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  const p = await b.newPage({ viewport: { width: 1366, height: 820 } });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const snap = async (name) => {
    await p.waitForTimeout(500);
    await p.screenshot({ path: "test-results/" + name + ".png" });
  };
  async function search(q) {
    await click("GPS");
    const input = p.getByLabel("Search GPS");
    await input.fill(q);
  }
  try {
    await p.goto("http://127.0.0.1:4173/");
    await p.waitForSelector(".district");
    await search("step2");
    assert((await p.locator(".hits button").count()) > 2);
    await snap("gps-search");
    await p.getByLabel("Search GPS").fill("mail.ts step2");
    await p.keyboard.press("Enter");
    await p.waitForSelector(".gpsStep");
    await snap("gps");
    await search("routes.ts step2");
    await p.locator(".hits button").first().click();
    console.log(await p.locator(".guidance").innerText());
    await p.keyboard.down("w");
    await p.waitForSelector(".visit:visible");
    await p.waitForTimeout(800);
    assert.equal(await p.locator(".meter").innerText(), "0 km/h");
    await p.keyboard.up("w");
    await p.keyboard.down("Space");
    await p.waitForTimeout(320);
    await p.keyboard.up("Space");
    await snap("gps-arrived");
    await p.keyboard.press("e");
    await p.waitForSelector(".room canvas");
    assert.equal(await p.getByLabel("Function floor").inputValue(), "2");
    await snap("gps-floor");
    await click("Read source");
    assert.match(await p.locator(".reader .marked").innerText(), /step2/);
    await click("Close source");
    await click("Exit building");
    await p.keyboard.down("w");
    await p.waitForFunction(
      () => parseInt(document.querySelector(".meter").innerText) > 0,
    );
    await p.keyboard.up("w");
    await p.setViewportSize({ width: 390, height: 844 });
    await search("mail.ts");
    await p.keyboard.press("Enter");
    await snap("gps-phone");
    await click("Cancel route");
    await p.waitForSelector(".visit");
    assert.deepEqual(errors, []);
    console.log("GPS checks passed");
  } catch (e) {
    await snap("gps-error");
    throw e;
  } finally {
    await b.close();
  }
})();
