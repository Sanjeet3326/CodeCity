const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1366, height: 820 } });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    await p.goto("http://127.0.0.1:4173/");
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const snap = async (name) => {
      await p.waitForTimeout(520);
      await p.screenshot({ path: "test-results/" + name + ".png" });
    };
    await p.waitForSelector(".district");
    await click("Drive");
    await p.keyboard.down("w");
    await p.waitForFunction(
      () => parseInt(document.querySelector(".meter").textContent) > 12,
    );
    await p.waitForTimeout(540);
    await p.keyboard.up("w");
    await snap("drive");
    await p.keyboard.press("e");
    await p.waitForSelector(".room canvas");
    await snap("inside");
    await p.mouse.click(690, 365);
    await p.waitForSelector(".reader");
    await p.keyboard.press("Escape");
    await click("Exit building");
    await click("Park");
    await p.locator(".visit").click();
    await p.waitForSelector(".room canvas");
    await p.keyboard.press("Escape");
    await click("Exit walk");
    await click("Hotspots");
    await click("Enter building");
    const lift = p.getByLabel("Function floor");
    await p.getByTitle("Next floor", { exact: true }).click();
    if ((await lift.inputValue()) !== "1") throw Error("floor");
    await click("Read source");
    console.log(await p.locator(".reader .marked").innerText());
    await p.keyboard.press("Escape");
    await snap("floor");
    await p.setViewportSize({ width: 390, height: 844 });
    await snap("visit-phone");
    await click("Exit building");
    await click("Close file");
    await click("Drive");
    await snap("drive-phone");
    if (errors.length) throw Error(errors.join("\n"));
    console.log("Visit passed");
  } finally {
    await b.close();
  }
})();
