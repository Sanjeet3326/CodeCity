import test from "node:test";
import assert from "node:assert/strict";
import {
  newRun,
  missions,
  examples,
  answerTask,
  advance,
} from "../../src/missions/missions.mjs";
const files = examples.map((ex) => ({
  path: ex.path,
  functions: [1],
  symbols: [ex.name],
  source: ex.source,
  lines: ex.source.split("\n").length,
  deps: [],
}));
test("matches demo outputs, includes each answer once", () => {
  for (let seed = 0; seed < 90; seed++) {
    const tasks = missions(files, true, seed);
    tasks.forEach((t) => {
      assert.equal(new Set(t.choices).size, 3);
      assert(t.choices.includes(t.answer));
    });
    assert.deepEqual(
      tasks.map((t) => Number(t.answer)),
      [2 ** (2 + (seed % 3)), (17 + (seed % 6)) * 3 - 10, (6 + (seed % 4)) * 2],
    );
  }
});
test("playthrough, streak and no repeated scoring", () => {
  let g = newRun(missions(files, true, 32));
  for (const task of g.tasks) {
    const won = answerTask(g, task.answer);
    assert.equal(answerTask(won, task.answer), won);
    g = advance(won);
  }
  assert.equal(g.phase, "won");
  assert.equal(g.score, 450);
});
test("pause, three mistakes, replay and assisted driving", () => {
  let g = newRun(missions(files, true, 52));
  const first = g.tasks[0];
  g.paused = true;
  assert.equal(answerTask(g, first.answer), g);
  g.paused = false;
  for (const option of first.choices.filter((c) => c !== first.answer)) {
    g = answerTask(g, option);
    assert.equal(answerTask(g, option), g);
  }
  g = advance(answerTask({ ...g, assist: true }, first.answer));
  assert.equal(g.score, 100);
  g = answerTask(
    g,
    g.tasks[1].choices.find((c) => c !== g.tasks[1].answer),
  );
  assert.equal(g.phase, "lost");
  assert.equal(g.lives, 0);
  assert.equal(newRun(g.tasks).lives, 3);
});
test("one imported file with no functions, anonymous functions and non-ASCII source", () => {
  for (const file of [
    {
      path: "layout.css",
      symbols: [],
      functions: [],
      source: "{}",
      lines: 1,
      deps: [],
    },
    {
      path: "a.py",
      symbols: ["Anonymous"],
      functions: [2],
      source: "# test\nλ = 4",
      lines: 2,
      deps: [],
    },
    ...files,
  ]) {
    const tasks = missions([file], false, 9);
    for (const t of tasks) {
      assert.equal(t.file, file);
      assert.equal(t.floor, 0);
      assert.equal(new Set(t.choices).size, 3);
      assert(t.choices.includes(t.answer));
    }
  }
});
