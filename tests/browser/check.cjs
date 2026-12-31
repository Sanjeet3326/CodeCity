const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 820 },
    });
    page.setDefaultTimeout(4500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text().slice(-900));
    });
    await page.goto("http://127.0.0.1:4173/");
    await page.waitForTimeout(1300);
    await page.screenshot({ path: "test-results/" + "preview.png" });
    console.log((await page.locator("body").innerText()).slice(-300));
    await page.getByText("Walk", { exact: true }).click();
    await page.keyboard.down("w");
    await page.waitForTimeout(560);
    await page.keyboard.up("w");
    await page.screenshot({ path: "test-results/" + "walk.png" });
    const clock = page.getByLabel("City time", { exact: true });
    async function preset(name, file) {
      await clock.click();
      await page.getByRole("button", { name, exact: true }).click();
      await clock.click();
      await page.waitForTimeout(450);
      await page.screenshot({ path: "test-results/" + file + ".png" });
    }
    await clock.click();
    const life = page.getByLabel("Cars and pedestrians");
    await life.uncheck();
    await page.waitForTimeout(180);
    await life.check();
    const pause = page.getByRole("button", { name: "Pause cycle" });
    if (await pause.count()) await pause.click();
    await page.getByRole("button", { name: "Resume cycle" }).click();
    const frozen = await clock.innerText();
    await page.waitForFunction(
      (s) => document.querySelector('[aria-label="City time"]').innerText !== s,
      frozen,
      { timeout: 4000 },
    );
    await clock.click();
    await preset("Dusk", "dusk");
    await preset("Night", "night");
    await page.getByText("Exit walk").click();
    await page.waitForTimeout(780);
    await page.screenshot({ path: "test-results/" + "skyline.png" });
    await preset("Day", "day");
    if (errors.length) throw Error(errors.join("\n"));
    await page.getByText("Map", { exact: true }).click();
    await page.waitForTimeout(720);
    await page.screenshot({ path: "test-results/" + "map.png" });
    await page.getByText("Hotspots").click();
    await page.waitForTimeout(720);
    await page.screenshot({ path: "test-results/" + "inspect.png" });
    await page.locator("article .dep").first().click();
    await page.getByTitle("Back", { exact: true }).click();
    await page.getByLabel("Jump to function").selectOption({ index: 2 });
    await page.locator(".marked").waitFor({ state: "attached" });
    await page.keyboard.press("Escape");
    await page.getByTitle("Reset view").click();
    await page.waitForTimeout(750);
    await page.getByTitle("Explore src/core").click();
    await page.locator(".scope").click();
    await page.waitForTimeout(700);
    await page.mouse.click(790, 420);
    await page.locator("article").waitFor();
    await page.keyboard.press("Escape");
    await page.getByTitle("Dependencies", { exact: true }).click();
    await page.getByTitle("Runtime trace", { exact: true }).click();
    await page.locator("main input").setInputFiles({
      name: "trace.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        '[{"from":"src/components/Card.ts","to":"src/components/Button.ts","ms":0}]',
      ),
    });
    await page.locator(".tools .active").nth(1).waitFor();
    await page.locator("label input").fill("engine");
    await page.locator(".file").first().click();
    await page.locator("pre").waitFor();
    await page.keyboard.press("Escape");
    await page.locator(".track button").first().click();
    await page.getByText("Initialize project").waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await page.waitForTimeout(800);
    await page.screenshot({ path: "test-results/" + "phone.png" });
    await page.locator("header .primary").click();
    await page
      .locator("input[webkitdirectory]")
      .setInputFiles(require("path").resolve("tests/fixtures"));
    await page.getByText("Snapshot", { exact: true }).waitFor();
    await page.locator("canvas").waitFor();
    await page.locator("header .primary").click();
    await page
      .locator('input[accept=".zip"]')
      .setInputFiles(require("path").resolve("tests/test-city.zip"));
    await page.getByText("ZIP", { exact: true }).waitFor({ state: "attached" });
    await page.getByText("Hotspots").click();
    await page.locator("article").waitFor();
    console.log(await page.locator(".inspectNav").innerText());
    if (errors.length) throw Error(errors.join("\n"));
    console.log("Browser checks passed");
  } finally {
    await browser.close();
  }
})();
