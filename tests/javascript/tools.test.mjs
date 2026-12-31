import test from "node:test";
import assert from "node:assert/strict";
import { cycles, replacements } from "../../src/project/tools.mjs";
import {
  draftKey,
  readDraft,
  saveDraft,
  recover,
} from "../../src/project/drafts.mjs";

test("groups cycles without reporting unrelated dependents", () => {
  const files = [
    ["a", ["b"]],
    ["b", ["a", "c"]],
    ["c", ["missing"]],
    ["d", ["b"]],
  ].map(([path, deps]) => ({ path, deps }));
  assert.deepEqual(cycles(files), [["a", "b"]]);
});
test("literal replacement protects the input files and enforces limits", () => {
  const files = [{ path: "a", source: "f.f" }];
  assert.equal(replacements(files, "f", "$&")[0].source, "$&.$&");
  assert.equal(files[0].source, "f.f");
  assert.throws(() => replacements(files, "f.f", ""));
  assert.throws(() => replacements(Array(51).fill(files[0]), "f", "x"));
});
test("recovery matches revision and original source and rescans applied edits", async () => {
  const storage = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => storage.get(k),
    setItem: (k, v) => storage.set(k, v),
    removeItem: (k) => storage.delete(k),
  };
  const project = { github: true, name: "fixture/app" },
    rev = { id: "1" },
    key = draftKey(project, rev, "f.py");
  const files = [{ path: "f.py", source: "a=1" }];
  assert.ok(saveDraft(key, "a=1", "a=2", "a=3"));
  assert.equal(readDraft(key, "a=1").draft, "a=3");
  assert.equal(readDraft(key, "a=2"), null);
  assert.equal(await recover(files, project, { id: "2" }), files);
  const [result] = await recover(files, project, rev, async (d) => {
    assert.deepEqual(d.knownPaths, ["f.py"]);
    return { files: [{ path: "f.py", source: d.files["f.py"], bugs: [] }] };
  });
  assert.ok(result.edited);
  assert.equal(result.source, "a=2");
  assert.equal(result.original, "a=1");
  saveDraft(key, null, null, null);
  assert.equal(storage.size, 0);
  delete globalThis.sessionStorage;
  assert.equal(saveDraft(key, "x", "y", null), false);
});
