import * as T from "three";

// Reuse a small number of textures even on repositories with thousands of facades.
export function signs(scene, buildings) {
  const panel = new T.PlaneGeometry(1.4, 0.315);
  const boards = [];
  function make() {
    const surface = document.createElement("canvas");
    surface.width = 512;
    surface.height = 116;
    const texture = new T.CanvasTexture(surface);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    const item = new T.Mesh(panel, new T.MeshBasicMaterial({ map: texture }));
    scene.add(item);
    return { item, texture, ctx: surface.getContext("2d") };
  }
  function paint(board, file, highlight) {
    if (board.file === file && board.highlight === highlight) return;
    board.file = file;
    board.highlight = highlight;
    const ctx = board.ctx;
    const parts = file.path.split("/"),
      name = parts.pop();
    ctx.fillStyle = highlight ? "#ffcc54" : "#112739";
    ctx.fillRect(0, 0, 512, 116);
    ctx.fillStyle = highlight ? "#163140" : "#7bffce";
    ctx.fillRect(0, 0, 9, 116);
    ctx.font = "bold 28px monospace";
    ctx.fillText(
      (parts.at(-1) || "root") + " / " + file.functions.length + " fn",
      27,
      37,
      463,
    );
    ctx.fillStyle = highlight ? "#163140" : "#f6fffd";
    ctx.font = "bold 49px monospace";
    ctx.fillText(name, 25, 93, 463);
    board.texture.needsUpdate = true;
  }
  let last = -1000;
  function tick(active, cam, goal, t) {
    if (!active) {
      for (const b of boards) b.item.visible = false;
      last = -1000;
      return;
    }
    if (t - last < 110) return;
    last = t;
    let count = 0;
    const nearby = buildings.filter(
      (o) =>
        Math.abs(o.position.x - cam.position.x) < 11 &&
        Math.abs(o.position.z - cam.position.z) < 11,
    );
    nearby.sort(
      (a, b) =>
        a.position.distanceToSquared(cam.position) -
        b.position.distanceToSquared(cam.position),
    );
    for (const o of nearby) {
      if (count >= 24) break;
      const side = Math.sign(cam.position.x - o.position.x),
        front = Math.sign(cam.position.z - o.position.z);
      const alongX =
        Math.abs(cam.position.x - o.position.x) > o.scale.x / 2 + 0.12;
      const alongZ =
        Math.abs(cam.position.z - o.position.z) > o.scale.z / 2 + 0.12;
      for (const onX of [true, false]) {
        if (onX ? !alongX : !alongZ) continue;
        const b = boards[count] ?? (boards[count] = make());
        b.item.position.set(
          o.position.x + (onX ? side * (o.scale.x / 2 + 0.06) : 0),
          Math.min(1.12, o.scale.y + 0.25),
          o.position.z + (!onX ? front * (o.scale.z / 2 + 0.055) : 0),
        );
        b.item.rotation.y = onX
          ? (side * Math.PI) / 2
          : front > 0
            ? 0
            : Math.PI;
        b.item.visible = true;
        paint(b, o.userData, goal?.file === o.userData);
        count++;
      }
    }
    for (let i = count; i < boards.length; i++) boards[i].item.visible = false;
  }
  return {
    tick,
    dispose() {
      boards.forEach((b) => b.texture.dispose());
    },
  };
}

// Floating checkpoint for the current source file.
export function checkpoint(group) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.fillStyle = "#ffcf54";
  ctx.fill();
  ctx.strokeStyle = "#14283a";
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.fillStyle = "#14283a";
  ctx.font = "bold 96px monospace";
  ctx.textAlign = "center";
  ctx.fillText("</>", 128, 159);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const token = new T.Sprite(new T.SpriteMaterial({ map }));
  token.scale.setScalar(0.54);
  group.add(token);
  return {
    tick(goal, t, enabled) {
      token.visible = !!goal && enabled;
      if (token.visible)
        token.position.set(
          goal.stop.x,
          1.03 + 0.07 * Math.sin(t * 0.003),
          goal.stop.z,
        );
    },
    dispose() {
      map.dispose();
    },
  };
}
