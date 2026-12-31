const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1366, height: 820 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click({ timeout: 10000 });
    const load = async () => {
      await p.locator("header .primary").click();
      await p
        .locator("input[webkitdirectory]")
        .setInputFiles(require("path").resolve("tests/fixtures"));
      await p.getByText("Snapshot", { exact: true }).waitFor();
    };
    await p.goto("http://127.0.0.1:4173/");
    await load();
    await click("Project tools");
    await p.getByLabel("Find text").fill("triangular");
    await p.getByLabel("Replacement text").fill("triangleTotal");
    await click("Apply locally to 2 files");
    await p.locator("main").waitFor({ state: "hidden" });
    await p.locator("header .primary").click();
    p.once("dialog", (d) => d.dismiss());
    await click("Explore sample city");
    assert.ok(await p.locator("main").isVisible());
    p.on("dialog", (d) => d.accept());
    await p.reload();
    await load();
    await click("Project tools");
    await p.getByText("Unpublished edits", { exact: true }).waitFor();
    await p
      .locator(".projectTools summary")
      .filter({ hasText: "main.py" })
      .click();
    assert.match(
      await p.locator(".projectTools pre").last().innerText(),
      /triangleTotal/,
    );
    assert.deepEqual(errors, []);
    console.log("Project tools and recovery passed");
  } finally {
    await b.close();
  }
})();
