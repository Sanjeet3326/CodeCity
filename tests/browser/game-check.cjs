const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  const p = await b.newPage({ viewport: { width: 1366, height: 820 } });
  const errors = [];
  p.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  const btn = (name) => p.getByRole("button", { name, exact: true });
  const click = (name) => btn(name).click({ timeout: 9000 });
  const snap = async (name) => {
    await p.waitForTimeout(500);
    await p.screenshot({ path: "test-results/" + name + ".png" });
  };
  try {
    await p.goto("http://127.0.0.1:4173/");
    await click("Play");
    await snap("arcade");
    await click("Start run");
    await click("Pause game");
    await click("Resume");
    for (let i = 0; i < 3; i++) {
      await p.locator(".gpsStep").filter({ hasText: /\S/ }).waitFor();
      console.log("Stop", i + 1, await p.locator(".guidance").innerText());
      if (!(await p.locator(".visit").isVisible())) await click("Autopilot");
      if (!i) await snap("patch-run");
      await p.locator(".visit").waitFor({ timeout: 95000 });
      await p.keyboard.press("e");
      await p.locator(".room canvas").waitFor();
      const lift = p.getByLabel("Function floor");
      await lift.waitFor();
      const options = await lift.locator("option").allTextContents();
      await lift.selectOption({
        index: options.findIndex((t) =>
          t.includes(["retryDelay", "cartTotal", "sendWindow"][i]),
        ),
      });
      await click("Run check");
      if (!i) await snap("challenge");
      const q = await p.locator(".terminalTask b").innerText();
      const v = Number(q.match(/\d+/)[0]);
      const expected = String(
        i === 0 ? 2 ** v : i === 1 ? 3 * v - 10 : 2 * (v + 5),
      );
      if (!i)
        await p
          .locator(".terminalTask div button")
          .filter({ hasNotText: new RegExp("^" + expected + "$") })
          .first()
          .click();
      await click(expected);
      if (i !== 2) await click("Next stop");
    }
    await p.getByText("City restored").waitFor();
    await snap("victory");
    await click("Play again");
    await click("Pause game");
    await click("Quit run");
    await p.locator(".modes").waitFor();
    await p.locator("header .primary").click();
    await p
      .locator("input[webkitdirectory]")
      .setInputFiles(require("path").resolve("tests/fixtures"));
    await p.getByText("Snapshot", { exact: true }).waitFor();
    await click("Play");
    await click("Start run");
    for (let i = 0; i < 2; i++) {
      await p.locator(".gpsStep").filter({ hasText: /\S/ }).waitFor();
      const path = (await p.locator(".guidance").innerText()).includes(
        "numbers_demo.py",
      )
        ? "numbers_demo.py"
        : "main.py";
      const tokens = require("fs")
        .readFileSync("tests/fixtures/" + path, "utf8")
        .split("\n")[0]
        .match(/\w+/g);
      if (!(await p.locator(".visit").isVisible())) await p.keyboard.press("p");
      await p.locator(".visit").waitFor({ timeout: 45000 });
      await p.keyboard.press("e");
      await click("Run check");
      const choices = p.locator(".terminalTask div button");
      const labels = await choices.allTextContents();
      const right = labels.findIndex((t) => tokens.includes(t));
      assert.ok(right >= 0);
      for (const j of labels
        .map((_, j) => j)
        .filter((j) => j !== right)
        .slice(0, 2 - i))
        await choices.nth(j).click();
      if (!i) {
        await choices.nth(right).click();
        await click("Next stop");
      }
    }
    await p.getByText("Out of lives").waitFor();
    await click("Free explore");
    await p.locator(".modes").waitFor();
    assert.deepEqual(errors, []);
    console.log("Game checks passed");
  } catch (e) {
    await snap("game-failure");
    throw e;
  } finally {
    await b.close();
  }
})();
