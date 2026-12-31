import test from "node:test";
import assert from "node:assert/strict";
import {
  levels,
  testPatch,
  savedPatches,
} from "../../src/missions/repairs.mjs";
const fixes = [
  "function lampPower(lamps, watts) {return watts * lamps}",
  "function tramFare(age, fare) {return age < 6 ? 0 : age >= 65 ? fare / 2 : fare}",
  "function gridSupply(readings, limit) {let n=0;for (const p of readings) n += Math.max(0, Math.min(p,limit)); return n}",
];
test("each incident starts broken and accepts equivalent repairs", () => {
  levels.forEach((level, i) => {
    const result = testPatch(level, level.code);
    assert.ok(result.rows.length >= 5);
    assert.equal(result.passed, false);
    assert.equal(testPatch(level, fixes[i]).passed, true);
  });
});
test("reject malformed code, ambient calls, infinite loops and excess operations", () => {
  for (const statement of [
    "return (",
    "alert(1)",
    "while(true){}",
    "return globalThis",
    "return Math.random()",
  ]) {
    assert.ok(
      testPatch(
        levels[0],
        "function lampPower(lamps, watts){" + statement + "}",
      ).error,
    );
  }
  const loop = "for (const v of readings) ".repeat(8) + "{}";
  assert.match(
    testPatch(
      levels[2],
      "function gridSupply(readings, limit){" + loop + "return 0}",
    ).error,
    /operations/,
  );
});
test("only contiguous valid repairs unlock levels", () => {
  globalThis.localStorage = {
    getItem: () => JSON.stringify([fixes[0], levels[1].code, fixes[2]]),
  };
  assert.deepEqual(savedPatches(), fixes.slice(0, 1));
  delete globalThis.localStorage;
});
