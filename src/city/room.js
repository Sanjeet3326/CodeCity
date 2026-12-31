import * as T from "three";

// A separate scene lets the street camera and the parked car keep their positions.
export function room(el, actions) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(65, 1, 0.045, 75);
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const canvas = renderer.domElement;
  el.append(canvas);
  const cube = new T.BoxGeometry(),
    mats = new Map(),
    targets = [],
    textures = [],
    keys = new Set();
  const stone = 0xdce2de,
    ink = 0x20343e,
    oak = 0xb77948,
    teal = 0x22625e;
  function mat(c) {
    if (c.isMaterial) return c;
    if (!mats.has(c)) mats.set(c, new T.MeshStandardMaterial({ color: c }));
    return mats.get(c);
  }
  function box(x, y, z, w, h, d, c) {
    const o = new T.Mesh(cube, mat(c));
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    scene.add(o);
    return o;
  }
  function luminous(c) {
    return new T.MeshBasicMaterial({ color: c });
  }
  const light = luminous(0xfff0bf),
    mint = luminous(0x67f5c6);
  const sun = new T.DirectionalLight(0xffead2, 2.4);
  sun.position.set(-3, 8, 5);
  scene.add(sun, new T.HemisphereLight(0xf4ffff, 0xffd9bf, 1.92));
  const lamp = new T.PointLight(0x62ffd0, 7, 5);
  lamp.position.set(0, 2, -3.1);
  scene.add(lamp);
  box(0, -0.09, 0, 12, 0.18, 10, ink);
  for (let i = -5; i < 5; i++)
    for (let k = -6; k < 6; k++)
      box(
        k + 0.5,
        0.003,
        i + 0.5,
        0.986,
        0.012,
        0.986,
        (i + k) % 2 ? 0x99a7a6 : 0xa1aead,
      );
  box(0, 4.6, 0, 12, 0.2, 10, stone);
  box(0, 2.25, -5, 12, 4.5, 0.2, teal);
  box(0, 2.25, 5, 12, 4.5, 0.2, stone);
  for (let i = -5; i <= 5; i++) box(i, 4.43, 0, 0.12, 0.15, 10, ink);
  for (const s of [-1, 1]) {
    box(s * 1.5, 4.385, 0, 0.1, 0.04, 9.8, light);
    box(s * 2.98, 0.022, -0.2, 0.055, 0.018, 9.1, mint);
    box(s * 5.99, 2.25, 0, 0.14, 4.5, 10, stone);
    box(s * 5.9, 2.4, 0, 0.06, 3, 7.6, luminous(0x9ad6e8));
    for (let i = 0; i < 21; i++) {
      const h = 0.52 + 1.57 * (0.5 + 0.5 * Math.sin(i * 75.3));
      box(s * 5.84, 0.9 + h / 2, i * 0.354 - 3.54, 0.06, h, 0.34, 0x648798);
      for (let j = 0; j < h - 0.2; j += 0.24)
        box(s * 5.79, 1 + j, i * 0.354 - 3.54, 0.04, 0.065, 0.22, 0xc2dcdf);
    }
    for (let j = -4; j <= 4; j++)
      box(s * 5.7, 2.3, j * 0.94, 0.21, 3.4, 0.077, ink);
    box(s * 5.71, 0.88, 0, 0.47, 0.12, 8.1, ink);
    for (let i = 0; i < 15; i++)
      box(s * (3.28 + 0.181 * i), 2.25, -4.84, 0.108, 4.46, 0.23, oak);
    box(s * 4.38, 2, -4.63, 1.66, 3.72, 0.21, ink);
    for (const k of [-1, 1])
      box(s * 4.38 + k * 0.375, 1.72, -4.492, 0.72, 3.4, 0.06, 0x819699);
    box(s * 4.38, 3.66, -4.48, 1.33, 0.057, 0.06, mint);
    box(s * 4.45, 0.42, 1.1, 1.05, 0.51, 3.1, teal);
    box(s * 4.78, 0.84, 1.1, 0.31, 0.72, 3.1, teal);
    for (let j = -1; j <= 1; j++)
      box(s * 4.3, 0.71, 1.1 + j, 0.79, 0.16, 0.98, 0x458883);
    for (let i of [-1, 1])
      box(s * 4.45, 0.165, 1.1 + i * 1.22, 0.93, 0.28, 0.12, oak);
    for (let z of [-2.5, 3.7]) {
      box(s * 5, 0.34, z, 0.7, 0.68, 0.7, 0xc78054);
      box(s * 5, 0.686, z, 0.62, 0.025, 0.62, 0x523e2c);
      for (let j = 0; j < 9; j++) {
        const f = box(
          s * 5 + Math.sin(j * 4) * 0.18,
          0.99 + (j % 3) * 0.16,
          z + Math.cos(j * 4) * 0.21,
          0.14,
          0.7 + (j % 3) * 0.25,
          0.15,
          [0x427644, 0x328373, 0x5c934a][j % 3],
        );
        f.rotation.z = Math.sin(j * 4) * 0.53;
        f.rotation.x = Math.cos(j * 4) * 0.39;
      }
    }
  }
  box(0, 2.34, -4.72, 6.27, 3.46, 0.3, ink);
  box(0, 0.46, -4.74, 5.9, 0.054, 0.06, mint);
  box(0, 0.465, -3.28, 2.96, 0.93, 0.74, ink);
  box(0, 0.96, -3.28, 3.22, 0.08, 1, oak);
  box(0, 0.75, -2.895, 2.6, 0.045, 0.025, mint);
  box(0, 1.68, 4.78, 2.4, 3.4, 0.26, ink);
  function sign(x, y, z, w, h, action, back = false) {
    const paper = document.createElement("canvas");
    paper.width = action === "source" ? 1536 : 576;
    paper.height = Math.round((paper.width * h) / w);
    const texture = new T.CanvasTexture(paper);
    texture.colorSpace = T.SRGBColorSpace;
    textures.push(texture);
    const screen = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: texture }),
    );
    screen.position.set(x, y, z);
    if (back) screen.rotation.y = Math.PI;
    screen.userData.action = action;
    targets.push(screen);
    scene.add(screen);
    return (text) => {
      const ctx = paper.getContext("2d");
      ctx.fillStyle = "#10222c";
      ctx.fillRect(0, 0, paper.width, paper.height);
      ctx.textAlign = "center";
      ctx.font = "bold 59px monospace";
      ctx.fillStyle = "#79fac6";
      ctx.fillText(text, 288, paper.height / 2 + 20, 548);
      texture.needsUpdate = true;
      return ctx;
    };
  }
  const monitor = sign(0, 2.34, -4.54, 6.04, 3.24, "source");
  const left = sign(-4.38, 2.08, -4.43, 1.42, 0.61, "prev");
  const right = sign(4.38, 2.08, -4.43, 1.42, 0.61, "next");
  sign(0, 2.14, 4.62, 2.1, 0.74, "exit", true)("EXIT");
  sign(0, 1.16, -3.21, 1.22, 0.31, "source")("READ SOURCE");
  for (const s of [-1, 1]) {
    const hit = box(4.38 * s, 1.7, -4.47, 1.5, 3.4, 0.01, ink);
    hit.userData.action = s === 1 ? "next" : "prev";
    targets.push(hit);
  }
  let yaw = 0,
    pitch = 0.06,
    drag,
    down,
    dirty = true,
    paused = false;
  const ray = new T.Raycaster();
  function resize() {
    const portrait = cam.aspect < 0.85;
    cam.aspect = el.clientWidth / el.clientHeight;
    if (portrait !== cam.aspect < 0.85) reset();
    cam.fov = cam.aspect < 0.85 ? 85 : 65;
    cam.updateProjectionMatrix();
    renderer.setSize(el.clientWidth, el.clientHeight);
    dirty = true;
  }
  function reset() {
    yaw = 0;
    pitch = 0.065;
    cam.position.set(0, 1.63, el.clientWidth < 600 ? 3.68 : 1.27);
    dirty = true;
  }
  const obs = new ResizeObserver(resize);
  obs.observe(el);
  resize();
  reset();
  function show(file, floor, incident) {
    const count = file.functions.length || 1;
    const line = incident || file.functions[floor] || 1;
    left(count === 1 ? "SOURCE" : "▼ DOWN");
    right(count === 1 ? "SOURCE" : "▲ UP");
    const ctx = monitor("");
    ctx.textAlign = "left";
    ctx.fillStyle = "#10222c";
    ctx.fillRect(0, 0, 1536, 840);
    ctx.fillStyle = "#72efc1";
    ctx.font = "bold 34px monospace";
    ctx.fillText(
      "FLOOR " + String(floor + 1).padStart(2, "0") + "    /    " + file.path,
      65,
      73,
      1390,
    );
    ctx.fillStyle = "#f1faf7";
    ctx.font = "bold 76px monospace";
    ctx.fillText(file.symbols?.[floor] || "Source file", 65, 175, 1390);
    ctx.fillStyle = "#31535b";
    ctx.fillRect(65, 210, 1400, 3);
    ctx.font = "37px monospace";
    file.source
      .split("\n")
      .slice(line - 1, line + 7)
      .forEach((str, i) => {
        const y = 286 + i * 56;
        ctx.fillStyle = "#82a2b3";
        ctx.fillText(String(line + i), 64, y, 110);
        ctx.fillStyle = i ? "#e1ecee" : "#ffd38e";
        ctx.fillText(str.replace(/\t/g, "  ").slice(0, 56), 195, y);
      });
    ctx.font = "bold 29px monospace";
    ctx.fillStyle = "#72efc1";
    ctx.fillText("OPEN SOURCE  ↗", 66, 774);
    dirty = true;
  }
  function key(e) {
    if (paused || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (
      [
        "KeyW",
        "KeyS",
        "KeyA",
        "KeyD",
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
      ].includes(e.code)
    ) {
      e.preventDefault();
      if (e.type === "keydown") keys.add(e.code);
      else keys.delete(e.code);
    }
  }
  function clear() {
    keys.clear();
    drag = null;
  }
  window.addEventListener("keydown", key);
  window.addEventListener("keyup", key);
  window.addEventListener("blur", clear);
  canvas.onpointerdown = (e) => {
    down = drag = [e.clientX, e.clientY];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    yaw -= (e.clientX - drag[0]) * 0.005;
    pitch = T.MathUtils.clamp(pitch - (e.clientY - drag[1]) * 0.005, -1.3, 1.3);
    drag = [e.clientX, e.clientY];
    dirty = true;
  };
  canvas.onpointercancel = clear;
  canvas.onpointerup = (e) => {
    drag = null;
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5)
      return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - r.left)) / r.width - 1,
        1 - (2 * (e.clientY - r.top)) / r.height,
      ),
      cam,
    );
    const action = ray.intersectObjects(targets, false)[0]?.object.userData
      .action;
    if (action) actions(action);
  };
  let last = 0;
  renderer.setAnimationLoop((t) => {
    const dt = Math.min(0.08, (t - last) / 1000);
    last = t;
    if (!dirty && (!keys.size || paused)) return;
    dirty = false;
    const k = (c) => Number(!paused && keys.has(c));
    yaw += (k("ArrowLeft") - k("ArrowRight")) * dt * 2;
    const forward = k("KeyW") + k("ArrowUp") - k("KeyS") - k("ArrowDown"),
      side = k("KeyD") - k("KeyA");
    const x = T.MathUtils.clamp(
      cam.position.x +
        dt * 3 * (side * Math.cos(yaw) - forward * Math.sin(yaw)),
      -5.3,
      5.3,
    );
    const z = T.MathUtils.clamp(
      cam.position.z -
        dt * 3 * (side * Math.sin(yaw) + forward * Math.cos(yaw)),
      -4.12,
      4.22,
    );
    const free = (x, z) =>
      !(Math.abs(x) < 1.8 && z < -2.53) &&
      !(Math.abs(x) > 3.6 && z > -0.7 && z < 2.97) &&
      !(Math.abs(x) > 4.4 && (Math.abs(z + 2.5) < 0.6 || z > 3.1));
    if (free(x, cam.position.z)) cam.position.x = x;
    if (free(cam.position.x, z)) cam.position.z = z;
    cam.rotation.set(pitch, yaw, 0, "YXZ");
    renderer.render(scene, cam);
  });
  return {
    show,
    reset,
    pause(v) {
      paused = v;
      clear();
    },
    move(k, v) {
      if (v) keys.add(k);
      else keys.delete(k);
    },
    destroy() {
      obs.disconnect();
      renderer.setAnimationLoop(null);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", clear);
      textures.forEach((t) => t.dispose());
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
