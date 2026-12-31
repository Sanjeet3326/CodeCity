const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const { levels } = await import("../../src/missions/repairs.mjs");
  const b = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  const p = await b.newPage({ viewport: { width: 1366, height: 820 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  const btn = (name) => p.getByRole("button", { name, exact: true }),
    click = (name) => btn(name).click({ timeout: 10000 });
  const snap = (path) =>
    p.screenshot({ path: "test-results/" + path + ".png" });
  try {
    await p.goto("http://127.0.0.1:4173/?v=8");
    await click("Play");
    await p.locator(".campaign button").first().waitFor();
    assert.equal(await p.locator(".campaign button:disabled").count(), 2);
    await p.locator(".campaign button").first().click();
    for (const [i, l] of levels.entries()) {
      await p.locator(".gpsStep").filter({ hasText: /\S/ }).waitFor();
      console.log(await p.locator(".guidance").innerText());
      if (!(await p.locator(".visit").isVisible())) await click("Autopilot");
      await p.locator(".visit").waitFor({ timeout: 115000 });
      await p.keyboard.press("e");
      const lift = p.getByLabel("Function floor");
      await lift.waitFor();
      const options = await lift.locator("option").allTextContents();
      await lift.selectOption({
        index: options.findIndex((t) => t.includes(l.symbol)),
      });
      await click("Debug function");
      const editor = p.getByLabel("Function code");
      assert.equal(await editor.inputValue(), l.code);
      assert.ok(await btn("Restore building").isDisabled());
      if (i === 0) {
        await editor.fill("function x(");
        await click("Run tests");
        await p.locator(".cases .bad").waitFor();
        await click("Reset code");
      }
      if (i === 2) await snap("repair-console");
      const solution = [
        l.code.replace("+", "*"),
        l.code.replace("<=", "<").replace(">", ">=").replace("* 2", "/ 2"),
        l.code.replace("= 1", "= 0").replace("= Math.max", "+= Math.min"),
      ][i];
      await editor.fill(solution);
      await click("Run tests");
      await click("Restore building");
      await btn("Explore city").waitFor();
      console.log("Restored", l.symbol);
      if (i < 2) await click("Next level");
    }
    await click("Explore city");
    await p.reload();
    await click("Play");
    await p.getByText("3 / 3 restored").waitFor();
    await snap("restored");
    await click("Free explore");
    await click("GPS");
    const search = p.locator(".finder input");
    await search.fill("lampPower");
    await p.locator(".hits button").first().click();
    await click("Autopilot");
    await p.locator(".visit").waitFor({ timeout: 115000 });
    await p.keyboard.press("e");
    await click("Read source");
    await p
      .locator(".reader")
      .getByText("return lamps * watts", { exact: false })
      .waitFor();
    assert.deepEqual(errors, []);
    console.log("Repair checks passed");
  } catch (e) {
    await snap("repair-failure");
    throw e;
  } finally {
    await b.close();
  }
})();
