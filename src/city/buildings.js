import * as T from "three";
export const colors = ["#51d5b4", "#ffbf4c", "#ff715d"];
export const level = (f) => (f.score > 12 ? 2 : f.score > 5 ? 1 : 0);
export function layout(files) {
  const groups = Map.groupBy(
    files,
    (f) => f.path.split("/").slice(0, -1).join("/") || "root",
  );
  const blocks = [];
  for (const [dir, list] of groups)
    for (let i = 0; i < list.length; i += 9)
      blocks.push({ dir, list: list.slice(i, i + 9) });
  const n = Math.ceil(Math.sqrt(blocks.length)),
    rows = Math.ceil(blocks.length / n),
    space = 9;
  return { blocks, n, rows, space, groups };
}
export function buildBlocks({
  blocks,
  n,
  space,
  W,
  D,
  max,
  box,
  outline,
  spots,
  towers,
  objects,
  labels,
  onDistrict,
  el,
}) {
  blocks.forEach(({ list, dir }, i) => {
    let X = ((i % n) + 0.5) * space - W / 2,
      Z = (Math.floor(i / n) + 0.5) * space - D / 2;
    box(X, 0.105, Z, 7.66, 0.21, 7.66, 0xcbd3d3);
    box(X, 0.22, Z, 7.53, 0.07, 7.53, 0xf4f2e9);
    for (let k = 0; k < 5; k++) {
      box(X - 2.9 + k * 0.26, 0.195, Z + 4.5, 0.13, 0.025, 1, 0xffffff);
      box(X + 4.5, 0.195, Z + 1.8 + k * 0.26, 1, 0.025, 0.13, 0xffffff);
    }
    // Pavement seams, drainage grilles and painted curb edges.
    for (const side of [-1, 1]) {
      box(X + side * 3.79, 0.223, Z, 0.058, 0.048, 7.6, 0xd6ccae);
      box(X, 0.223, Z + side * 3.79, 7.6, 0.048, 0.058, 0xd6ccae);
      box(X + side * 3.91, 0.19, Z, 0.027, 0.014, 7.35, 0xffda77);
      box(X, 0.19, Z + side * 3.91, 7.35, 0.014, 0.027, 0xffda77);
      for (let k = -3; k <= 3; k++) {
        box(X + side * 3.46, 0.257, Z + k, 0.61, 0.003, 0.014, 0xaab6b9);
        box(X + k, 0.257, Z + side * 3.46, 0.014, 0.003, 0.61, 0xaab6b9);
      }
    }
    let top = 0,
      anchor;
    list.forEach((f, j) => {
      const colCount = Math.min(3, list.length - j + (j % 3));
      const x = X + ((j % 3) - (colCount - 1) / 2) * 2.23,
        z =
          Z + (Math.floor(j / 3) - (Math.ceil(list.length / 3) - 1) / 2) * 2.23;
      const h = 0.62 + Math.sqrt(f.lines / max) * Math.min(10, 3 + n * 1.85),
        w = 1.56 + (j % 3) * 0.12,
        c = colors[level(f)];
      const roof = new T.Vector3(x, h + 0.45, z);
      spots.set(f.path, {
        roof,
        gate: new T.Vector3(x, 0.31, z + 1.04),
        corner: new T.Vector3(X + 4.5, 0.25, Z + 4.5),
      });
      if (h > top) {
        top = h;
        anchor = roof;
      }
      if (j) towers.at(-1).end = objects.length;
      box(x + 0.21, 0.265, z - 0.18, w + 0.35, 0.02, 2, 0xb6c3c3);
      box(x, 0.31, z, w + 0.16, 0.13, 1.9, 0x485966);
      towers.push({ index: objects.length, f });
      if (f.service) {
        const indicator = f.service === "online" ? 0x53ffbb : 0xff3848;
        box(x, h + 0.66, z, 0.12, 0.48, 0.12, 0x26394b);
        box(x, h + 0.97, z, 0.46, 0.26, 0.46, indicator);
        box(x, h + 0.385, z, w + 0.16, 0.115, 1.91, indicator);
      }
      box(x, h / 2 + 0.36, z, w, h, 1.74, c);
      outline(x, 0.36, z, w, h, 1.74);
      box(x, h + 0.375, z, w + 0.08, 0.09, 1.82, c);
      box(x, h + 0.426, z, w - 0.21, 0.025, 1.5, c);
      if (h > 4) {
        box(x - 0.24, h + 0.54, z - 0.2, 0.68, 0.22, 0.62, 0xe1e5de);
        box(x - 0.24, h + 0.66, z - 0.2, 0.48, 0.025, 0.42, 0x77848a);
        if (j % 2)
          box(x + 0.43, h + 0.91, z - 0.47, 0.06, 0.95, 0.06, 0x364757);
      }
      // Street-facing glazed entrances and small cantilevered awnings.
      const side = j % 3 === 0 ? -1 : 1;
      if (j % 3 !== 1 && h > 0.67) {
        box(x + side * (w / 2 + 0.036), 0.553, z, 0.06, 0.55, 0.54, 0x193749);
        box(x + side * (w / 2 + 0.07), 0.548, z, 0.02, 0.49, 0.43, 0x244357);
        box(x + side * (w / 2 + 0.084), 0.548, z, 0.024, 0.49, 0.019, 0xc2d0cf);
        for (const wing of [-1, 1]) {
          box(
            x + side * (w / 2 + 0.044),
            0.571,
            z + 0.537 * wing,
            0.045,
            0.475,
            0.457,
            0x213746,
          );
          box(
            x + side * (w / 2 + 0.07),
            0.571,
            z + 0.537 * wing,
            0.018,
            0.428,
            0.421,
            0x2a485b,
          );
          box(
            x + side * (w / 2 + 0.082),
            0.66,
            z + 0.537 * wing,
            0.019,
            0.016,
            0.428,
            0x152c40,
          );
        }
        box(x + side * (w / 2 + 0.098), 0.873, z, 0.31, 0.045, 0.85, 0x243343);
        box(x + side * (w / 2 + 0.14), 0.842, z, 0.16, 0.026, 0.73, 0x2a485b);
      }
      let floors = Math.min(30, f.functions.length);
      for (let k = 0; k < floors; k++) {
        const lobby = h > 0.9 ? 0.57 : 0;
        const y = 0.36 + lobby + ((k + 0.53) * (h - lobby)) / floors,
          th = Math.min(0.27, ((h - lobby) / floors) * 0.48);
        for (let s of [-1, 1]) {
          box(x, y, z + s * 0.87, w - 0.26, th, 0.024, 0x244357);
          box(x + (s * w) / 2, y, z, 0.024, th, 1.44, 0x2a485b);
        }
      }
      for (let s of [-1, 1])
        for (let a of [-1, 1]) {
          box(x + a * w * 0.165, h / 2 + 0.36, z + s * 0.89, 0.09, h, 0.04, c);
          box(
            x + s * (w / 2 + 0.02),
            h / 2 + 0.36,
            z + a * 0.29,
            0.04,
            h,
            0.09,
            c,
          );
        }
    });
    towers.at(-1).end = objects.length;
    if (labels.length < 120 && !labels.some((l) => l.dir === dir)) {
      let tag = document.createElement("button");
      tag.title = "Explore " + dir;
      tag.onclick = () => onDistrict(dir);
      tag.className = "district";
      tag.textContent = dir.split("/").pop();
      el.append(tag);
      labels.push({ dir, tag, anchor });
    }
  });
}
