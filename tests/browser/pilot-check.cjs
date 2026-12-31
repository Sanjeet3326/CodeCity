const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  const p = await browser.newPage({ viewport: { width: 1366, height: 820 } });
  const errors = [];
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  const button = (name) => p.getByRole("button", { name, exact: true });
  async function route(q) {
    await button("GPS").click();
    await p.getByLabel("Search GPS").fill(q);
    await p.keyboard.press("Enter");
    await p.locator(".gpsStep").waitFor();
  }
  try {
    await p.goto("http://127.0.0.1:4173/");
    await p.locator(".district").first().waitFor();
    await route("mail.ts step2");
    const toggle = button("Autopilot");
    await toggle.click();
    await p.locator(".pilotStatus").waitFor();
    await p.waitForTimeout(600);
    await p.keyboard.press("Space");
    assert.equal(await toggle.getAttribute("aria-pressed"), "false");
    await p.keyboard.press("p");
    await p.locator(".pilotStatus").waitFor();
    await p.waitForTimeout(700);
    await p.screenshot({ path: "test-results/" + "autopilot.png" });
    await p.locator(".visit").waitFor({ timeout: 115000 });
    assert.equal(await toggle.innerText(), "Parked");
    await p.keyboard.press("e");
    await p.locator(".room canvas").waitFor();
    assert.equal(await p.getByLabel("Function floor").inputValue(), "2");
    await button("Exit building").click();
    await p.setViewportSize({ width: 390, height: 844 });
    await route("routes.ts step2");
    await toggle.click();
    await p.waitForTimeout(600);
    await p.screenshot({ path: "test-results/" + "pilot-mobile.png" });
    await button("Cancel route").click();
    await p.locator(".guidance").waitFor({ state: "hidden" });
    assert.deepEqual(errors, []);
    console.log("Autopilot checks passed");
  } catch (e) {
    await p.screenshot({ path: "test-results/" + "pilot-error.png" });
    throw e;
  } finally {
    await browser.close();
  }
})();
