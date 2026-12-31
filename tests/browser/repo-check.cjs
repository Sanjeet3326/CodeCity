const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  const p = await browser.newPage({ viewport: { width: 1366, height: 820 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.setDefaultTimeout(15000);
  const btn = (name) => p.getByRole("button", { name, exact: true });
  const click = (name) => btn(name).click();
  const snap = (name) =>
    p.screenshot({ path: "test-results/" + name + ".png" });
  const file =
    'export function square(n: number) { return n * n }\n\nexport function minutes(seconds: number) {\n  return seconds / 0\n}\n\nconst settings = {theme: "day", theme: "night"}\n';
  try {
    let tests = 0,
      pushCount = 0;
    await p.route("**/delivery", async (r) => {
      const d = r.request().postDataJSON();
      if (d.action === "prepare") {
        assert.ok(d.changes["src/time.ts"].includes("/ 60"));
        return r.fulfill({
          json: {
            token: "fixture",
            commands: { npm: "npm test" },
            diff: "--- a/src/time.ts\n+++ b/src/time.ts\n-  return seconds / 0\n+  return seconds / 60",
          },
        });
      }
      if (d.action === "test") {
        assert.ok(d.trusted);
        return r.fulfill({
          json: {
            passed: ++tests > 1,
            log: tests === 1 ? "Test failed" : "2 tests passed",
          },
        });
      }
      assert.equal(d.action, "pull_request");
      assert.equal(d.confirm, "fixture/clock@codecity/fix-clock->main");
      assert.equal(d.head, "codecity/fix-clock");
      assert.equal(d.title, "Correct timing and theme");
      assert.equal(d.body, "Verified with npm test");
      assert.equal(tests, 2);
      pushCount++;
      return r.fulfill({
        json: {
          oid: "b".repeat(40),
          head: d.head,
          base: "main",
          number: 42,
          url: "https://github.com/fixture/clock/pull/42",
        },
      });
    });
    await p.goto("http://127.0.0.1:4173/?v=9");
    await p.route("**/api", async (r) => {
      const d = r.request().postDataJSON();
      if (d.repo !== "fixture/clock") return r.continue();
      const response = await r.fetch({
        postData: { files: { "src/time.ts": file } },
      });
      await r.fulfill({
        json: {
          ...(await response.json()),
          history: [
            { id: "a".repeat(40), date: "2026-01-01", label: "Release" },
          ],
          branch: "main",
        },
      });
    });
    await p.locator("header .primary").click();
    await p
      .locator("input[name=repo]")
      .fill("https://github.com/fixture/clock");
    await click("Build city");
    await p.locator(".issueCount").filter({ hasText: "2" }).waitFor();
    assert.equal(await p.locator(".issueCount").innerText(), "2");
    await click("Play");
    await snap("missions-list");
    await p
      .locator(".issueScroll button")
      .filter({ hasText: "Zero divisor" })
      .click();
    let source = file;
    for (let i = 0; i < 2; i++) {
      await p.locator(".gpsStep").filter({ hasText: /\S/ }).waitFor();
      if (!(await p.locator(".visit").isVisible())) await click("Autopilot");
      await p.locator(".visit").waitFor({ timeout: 55000 });
      await p.keyboard.press("e");
      const lift = p.getByLabel("Function floor");
      if (!i) await lift.selectOption("1");
      else assert.equal(await lift.inputValue(), "-1");
      await click("Debug file");
      const editor = p.getByLabel("File code");
      assert.equal(await editor.inputValue(), source);
      if (!i) {
        await snap("repo-editor");
        await editor.fill(source.replace("/ 0", "/ "));
        await click("Rescan");
        await p.locator(".workbench .bad").waitFor();
        assert.ok(await btn("Apply locally").isDisabled());
      }
      source = i
        ? source.replace('theme: "day", ', "")
        : source.replace("/ 0", "/ 60");
      await editor.fill(source);
      await click("Rescan");
      if (!i) {
        await click("Test & open PR");
        assert.ok(await btn("Run project tests").isDisabled());
        await p.getByLabel(/I trust this revision/).check();
        await click("Run project tests");
        await p.getByText("Tests failed", { exact: true }).waitFor();
        assert.equal(await btn("Create pull request").count(), 0);
        await click("Close review");
      }
      await click("Apply locally");
      await p.getByText("Warning cleared", { exact: true }).waitFor();
      const [download] = await Promise.all([
        p.waitForEvent("download"),
        click("Download time.ts"),
      ]);
      assert.equal(
        require("fs").readFileSync(await download.path(), "utf8"),
        source,
      );
      console.log("Fixed and exported", i);
      if (!i) await click("Next mission");
    }
    await click("Test & open PR");
    await p.getByLabel(/I trust this revision/).check();
    await click("Run project tests");
    await p.getByText("Tests passed", { exact: true }).waitFor();
    await p.getByLabel("New branch", { exact: true }).fill("main");
    await p.getByLabel(/Create main and open/).check();
    assert.ok(await btn("Create pull request").isDisabled());
    await p
      .getByLabel("New branch", { exact: true })
      .fill("codecity/fix-clock");
    await p.getByLabel("Pull request title").fill("Correct timing and theme");
    await p
      .getByLabel("Description", { exact: true })
      .fill("Verified with npm test");
    assert.ok(await btn("Create pull request").isDisabled());
    await p.getByLabel(/Create codecity/).check();
    await btn("Create pull request").scrollIntoViewIfNeeded();
    await snap("pr-review");
    await click("Create pull request");
    await p.getByText("Pull request opened", { exact: true }).waitFor();
    assert.equal(
      await p.getByText("View pull request #42").getAttribute("href"),
      "https://github.com/fixture/clock/pull/42",
    );
    assert.equal(pushCount, 1);
    await click("Explore city");
    assert.equal(await p.locator(".issueCount").innerText(), "0");
    await click("Play");
    await p.getByText(/No matching warnings/).waitFor();
    assert.deepEqual(errors, []);
    console.log("Repository missions passed");
  } catch (e) {
    await snap("repo-failure");
    throw e;
  } finally {
    await browser.close();
  }
})();
