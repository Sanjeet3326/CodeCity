// Tarjan's algorithm groups files connected by circular imports.
export function cycles(files) {
  const graph = new Map(files.map((f) => [f.path, f.deps]));
  const ids = new Map(),
    low = new Map(),
    stack = [],
    active = new Set(),
    groups = [];
  function visit(path) {
    const id = ids.size;
    ids.set(path, id);
    low.set(path, id);
    stack.push(path);
    active.add(path);
    for (const next of graph.get(path)) {
      if (!graph.has(next)) continue;
      if (!ids.has(next)) {
        visit(next);
        low.set(path, Math.min(low.get(path), low.get(next)));
      } else if (active.has(next))
        low.set(path, Math.min(low.get(path), ids.get(next)));
    }
    if (low.get(path) !== id) return;
    const group = [];
    let item;
    do {
      item = stack.pop();
      active.delete(item);
      group.push(item);
    } while (item !== path);
    if (group.length > 1) groups.push(group.sort());
  }
  for (const file of files) if (!ids.has(file.path)) visit(file.path);
  return groups;
}

export function replacements(files, find, replace) {
  if (!find || find === replace) return [];
  const changes = [];
  for (const file of files) {
    const first = file.source.indexOf(find);
    if (first < 0) continue;
    const count = file.source.split(find).length - 1;
    if (changes.length >= 50)
      throw Error("More than 50 files match. Narrow the search.");
    if (file.source.length + count * (replace.length - find.length) > 150000)
      throw Error("Replacement too large in " + file.path);
    const source = file.source.replaceAll(find, () => replace);
    if (!source.trim() || new TextEncoder().encode(source).length > 150000)
      throw Error("Empty or oversized file after replacement in " + file.path);
    changes.push({ file, source, count });
  }
  return changes;
}
