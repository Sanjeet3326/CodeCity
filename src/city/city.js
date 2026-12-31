import { signs, checkpoint } from "./signs";
import { pilot } from "../driving/autopilot.mjs";
import { destination, routeTo, drawRoute } from "../driving/gps.mjs";
import { makeCar } from "../driving/drive";
import { streetLife } from "./streetLife";
import { lighting } from "./lighting";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { layout, buildBlocks, level, colors } from "./buildings";
export { level, colors };
export function city(
  el,
  files,
  onPick,
  hover,
  events,
  onDistrict,
  world,
  enter,
  notifyPilot,
) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-20, 20, 20, -20, 0.1, 1400);
  const street = new T.PerspectiveCamera(68, 1, 0.06, 850);
  const keys = new Set();
  let yaw = 0,
    pitch = 0.16,
    drag = null,
    lastTime = 0;
  function place() {
    // Begin on a clear avenue, facing the centre of the city.
    street.position.set(
      n % 2 ? Math.min(4.48, W / 2 - 0.25) : 0,
      0.61,
      D / 2 - 0.38,
    );
    yaw = n === 1 ? 0.5 : 0.09;
    pitch = 0.113;
  }
  let inside = false,
    nearest = null;
  let goal = null,
    arrival = false;
  let auto = null,
    reported = "";
  function report(value) {
    if (reported !== value) {
      reported = value;
      notifyPilot(value);
    }
  }
  function disengage() {
    if (auto) {
      auto = null;
      player.park();
    }
    report("");
  }
  function togglePilot() {
    if (auto) {
      disengage();
      return;
    }
    if (!player.started) player.reset();
    if (!goal || mode !== "drive" || arrival || inside) return;
    release();
    player.park();
    auto = pilot(player.pos, player.heading, goal);
    report("Following GPS");
  }
  const streetMode = () => mode === "walk" || mode === "drive";
  function visit(file, floor) {
    if (world.freeze) return;
    if (world.playing) {
      if (!arrival || !goal) return;
      file = goal.file;
      floor = undefined;
    }
    if (!file && goal && mode === "drive" && !arrival) return;
    if (!file) file = arrival && goal ? goal.file : nearest;
    if (!file || inside) return;
    player.park();
    release();
    hover(null);
    enter(file, floor);
  }
  function key(e) {
    if (e.type === "keyup") {
      keys.delete(e.code);
      return;
    }
    // Steering and throttle are tracked until keyup, including after a GPS stop.
    if (e.repeat) return;
    if (
      !streetMode() ||
      world.freeze ||
      inside ||
      document.querySelector(".shade,article") ||
      /INPUT|SELECT/.test(e.target.tagName)
    )
      return;
    if (e.code === "KeyP") {
      togglePilot();
      return;
    }
    if (e.code === "KeyE" && !e.repeat) {
      visit();
      return;
    }
    if (e.code === "KeyR" && mode === "drive") {
      disengage();
      player.reset();
      return;
    }
    if (
      [
        "Space",
        "KeyW",
        "KeyA",
        "KeyS",
        "KeyD",
        "ArrowUp",
        "ArrowLeft",
        "ArrowDown",
        "ArrowRight",
      ].includes(e.code)
    ) {
      e.preventDefault();
      disengage();
      if (e.type === "keydown") keys.add(e.code);
      else keys.delete(e.code);
    }
  }
  function release() {
    disengage();
    keys.clear();
    drag = null;
  }
  window.addEventListener("keydown", key);
  window.addEventListener("keyup", key);
  window.addEventListener("blur", release);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  el.append(renderer.domElement);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = 1.47;
  controls.minZoom = 0.28;
  controls.maxZoom = 36;
  controls.zoomToCursor = true;
  const { blocks, n, rows, space, groups } = layout(files);
  const objects = [],
    spots = new Map(),
    labels = [],
    towers = [],
    edges = [],
    cars = [];
  const cube = new T.BoxGeometry(),
    dummy = new T.Object3D();
  function box(x, y, z, w, h, d, c) {
    objects.push([x, y, z, w, h, d, c]);
  }
  function outline(x, y, z, w, h, d) {
    const a = w / 2,
      b = d / 2;
    for (let i of [-1, 1])
      for (let j of [-1, 1]) {
        const X = x + i * a,
          Z = z + j * b;
        edges.push(X, y, Z, X, y + h, Z, X, y + h, Z, x - i * a, y + h, Z);
      }
  }
  const ambient = new T.HemisphereLight(0xffffff, 0xc6cad6, 1.88);
  scene.add(ambient);
  const sun = new T.DirectionalLight(0xfffcf4, 2.02);
  sun.position.set(-6, 11, 5);
  scene.add(sun);
  const max = Math.max(...files.map((f) => f.lines));
  const W = n * space,
    D = rows * space;
  box(0, -0.55, 0, W + 1.68, 0.55, D + 1.68, 0x84969c);
  box(0, -0.16, 0, W + 1.68, 0.25, D + 1.68, 0xeff1ec);
  box(0, 0.055, 0, W + 1.4, 0.25, D + 1.4, 0x46535e);
  for (let i = 1; i < n; i++)
    for (let j = -D / 2; j < D / 2; j += 0.95)
      box(i * space - W / 2, 0.19, j, 0.055, 0.02, 0.46, 0xfffbe5);
  for (let i = 1; i < rows; i++)
    for (let j = -W / 2; j < W / 2; j += 0.95)
      box(j, 0.19, i * space - D / 2, 0.46, 0.02, 0.055, 0xfffbe5);
  const life = streetLife(scene, blocks, n, W, D, box, world);
  buildBlocks({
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
  });
  const mesh = new T.InstancedMesh(
    cube,
    new T.MeshLambertMaterial(),
    objects.length,
  );
  objects.forEach(([x, y, z, w, h, d, c], i) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, new T.Color(c));
  });
  scene.add(mesh);
  const light = lighting(scene, renderer, mesh, sun, ambient, W, D, world, el);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(edges, 3));
  scene.add(
    new T.LineSegments(
      geo,
      new T.LineBasicMaterial({
        color: 0x1c3944,
        transparent: true,
        opacity: 0.55,
      }),
    ),
  );
  const links = new T.Group();
  scene.add(links);
  const routes = [];
  function route(a, b) {
    const access = (p) => [
      p.gate,
      new T.Vector3(p.corner.x, 0.31, p.gate.z),
      p.corner,
    ];
    const points = [
      ...access(a),
      new T.Vector3(b.corner.x, 0.25, a.corner.z),
      ...access(b).reverse(),
    ];
    const road = new T.CurvePath();
    points.slice(1).forEach((p, i) => {
      if (!p.equals(points[i])) road.add(new T.LineCurve3(points[i], p));
    });
    return road;
  }
  const lineMat = new T.LineBasicMaterial({
    color: 0x5145df,
    transparent: true,
    opacity: 0.72,
  });
  const roadMat = new T.MeshBasicMaterial({ color: 0x8e91ff });
  files.forEach((f) =>
    f.deps.forEach((d) => {
      if (!spots.has(d) || routes.length >= 3000) return;
      const A = spots.get(f.path),
        B = spots.get(d),
        a = A.roof,
        b = B.roof;
      const curve = new T.QuadraticBezierCurve3(
        a,
        a
          .clone()
          .lerp(b, 0.5)
          .add(new T.Vector3(0, 3 + a.distanceTo(b) * 0.32, 0)),
        b,
      );
      const line = new T.Line(
        new T.BufferGeometry().setFromPoints(curve.getPoints(32)),
        lineMat,
      );
      if (files.length < 350)
        for (const { v1, v2 } of route(A, B).curves) {
          const strip = new T.Mesh(cube, roadMat);
          strip.position.lerpVectors(v1, v2, 0.5);
          strip.scale.set(0.16, 0.06, v1.distanceTo(v2));
          strip.lookAt(v2);
          line.add(strip);
        }
      links.add(line);
      routes.push({ line, a: f.path, b: d });
    }),
  );
  const marker = new T.BoxHelper(new T.Mesh(cube), 0x101d39);
  marker.material.depthTest = false;
  marker.renderOrder = 10;
  const pin = document.createElement("div");
  pin.className = "pin";
  el.append(pin);
  scene.add(marker);
  marker.visible = false;
  const ray = new T.Raycaster(),
    pointer = new T.Vector2();
  const hitBoxes = towers.map(({ index, f }) => {
    let [x, y, z, w, h, d] = objects[index],
      m = new T.Mesh(cube, mesh.material);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.updateMatrixWorld();
    m.userData = f;
    return m;
  });
  const player = makeCar(scene, W, D, life.getActors);
  const signage = signs(scene, hitBoxes);
  const guidance = new T.Group();
  const badge = checkpoint(guidance);
  const routeMat = new T.MeshBasicMaterial({
    color: 0x14dffe,
    transparent: true,
    opacity: 0.84,
  });
  const pathLines = Array.from({ length: 4 }, () => {
    const piece = new T.Mesh(cube, routeMat);
    guidance.add(piece);
    return piece;
  });
  const stopMark = new T.Mesh(
    new T.RingGeometry(0.31, 0.44, 36),
    new T.MeshBasicMaterial({ color: 0xffd652, side: T.DoubleSide }),
  );
  stopMark.rotation.x = -Math.PI / 2;
  guidance.add(stopMark);
  const outlineGPS = new T.BoxHelper(hitBoxes[0], 0xffdf56);
  guidance.add(outlineGPS);
  guidance.visible = false;
  scene.add(guidance);
  let lastHud = -1;
  function updateHud(t) {
    if (t - lastHud < 85) return;
    lastHud = t;
    const driving = mode === "drive",
      p = driving ? player.pos : street.position;
    let closest = Infinity;
    for (const o of hitBoxes) {
      const d = (o.position.x - p.x) ** 2 + (o.position.z - p.z) ** 2;
      if (d < closest) {
        closest = d;
        nearest = o.userData;
      }
    }
    const route = goal
      ? routeTo(p, driving ? player.heading : yaw, goal)
      : null;
    if (driving && route?.arrived && !arrival) {
      player.park();
      release();
    }
    arrival =
      !!goal &&
      (route.arrived ||
        (!driving && Math.hypot(p.x - goal.tower.x, p.z - goal.tower.z) < 1.8));
    if (arrival) nearest = goal.file;
    if (goal && driving && !auto) report(arrival ? "Parked" : "");
    const visitButton = document.querySelector(".visit");
    if (visitButton) visitButton.hidden = !!goal && driving && !arrival;
    if (route) {
      const direction = document.querySelector(".gpsStep"),
        distance = document.querySelector(".gpsDistance");
      if (direction)
        direction.textContent = arrival
          ? "Arrived · Enter building"
          : driving
            ? route.instruction
            : "Walk to the yellow marker";
      if (distance) distance.textContent = arrival ? "" : route.remaining;
      pathLines.forEach((piece, i) => {
        const a = route.path[i],
          b = route.path[i + 1];
        piece.visible = !!b && !arrival;
        if (!piece.visible) return;
        piece.scale.set(
          Math.abs(a.x - b.x) + 0.1,
          0.012,
          Math.abs(a.z - b.z) + 0.1,
        );
        piece.position.set((a.x + b.x) / 2, 0.218, (a.z + b.z) / 2);
      });
    }
    const prompt = document.querySelector(".visitName");
    if (prompt && nearest) {
      prompt.textContent = nearest.path.split("/").pop();
      prompt.title = nearest.path;
    }
    if (!driving) return;
    const meter = document.querySelector(".meter");
    if (meter)
      meter.textContent =
        (player.speed < 0 ? "R " : "") + Math.abs(player.speed) + " km/h";
    const map = document.querySelector(".miniMap");
    if (!map) return;
    const ctx = map.getContext("2d");
    const xs = [p.x],
      zs = [p.z];
    if (route)
      for (const pt of [...route.path, goal.tower]) {
        xs.push(pt.x);
        zs.push(pt.z);
      }
    const span = Math.max(
      Math.min(36, Math.max(W, D)),
      Math.max(...xs) - Math.min(...xs) + 4,
      Math.max(...zs) - Math.min(...zs) + 4,
    );
    const scale = 211 / span;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#182636";
    ctx.fillRect(0, 0, 240, 240);
    ctx.translate(120, 120);
    ctx.scale(scale, scale);
    const center = (values, size) =>
      T.MathUtils.clamp(
        (Math.min(...values) + Math.max(...values)) / 2,
        -Math.max(0, (size - span) / 2),
        Math.max(0, (size - span) / 2),
      );
    const tx = center(xs, W),
      tz = center(zs, D);
    ctx.translate(-tx, -tz);
    ctx.fillStyle = "#84939c";
    ctx.fillRect(-W / 2, -D / 2, W, D);
    for (const o of hitBoxes) {
      ctx.fillStyle =
        o.userData === (goal?.file ?? nearest) ? "#fff5b4" : "#34465a";
      ctx.fillRect(o.position.x - 0.94, o.position.z - 0.94, 1.88, 1.88);
    }
    if (route) drawRoute(ctx, route, goal, scale);
    ctx.translate(p.x, p.z);
    ctx.scale(1 / scale, 1 / scale);
    ctx.rotate(-player.heading);
    ctx.fillStyle = "#ff6434";
    ctx.strokeStyle = "white";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(10, 10);
    ctx.lineTo(0, 6);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  let down,
    selected,
    show = false,
    traffic = false,
    start = 0;
  function pick(e) {
    const r = el.getBoundingClientRect();
    pointer.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      1 - ((e.clientY - r.top) / r.height) * 2,
    );
    ray.setFromCamera(pointer, streetMode() ? street : camera);
    const hit = ray.intersectObjects(hitBoxes, false)[0];
    if (streetMode() && !world.playing) {
      const sphere = new T.Sphere(),
        point = new T.Vector3();
      let best = Math.min(9, hit?.distance ?? Infinity),
        role;
      for (const actor of life.getActors()) {
        sphere.center.set(actor.x, actor.car ? 0.37 : 0.52, actor.z);
        sphere.radius = actor.car ? 0.29 : 0.145;
        if (ray.ray.intersectSphere(sphere, point)) {
          const d = point.distanceTo(street.position);
          if (d < best) {
            role = actor.def.role;
            best = d;
          }
        }
      }
      if (role) return { userData: role.file, role };
    }
    return hit?.object;
  }
  const canvas = renderer.domElement;
  canvas.onpointerdown = (e) => {
    down = [e.clientX, e.clientY];
    if (mode === "walk") {
      drag = down;
      canvas.setPointerCapture(e.pointerId);
    }
    hover(null);
  };
  canvas.onpointermove = (e) => {
    if (drag && mode === "walk") {
      yaw -= (e.clientX - drag[0]) * 0.005;
      pitch = T.MathUtils.clamp(
        pitch - (e.clientY - drag[1]) * 0.005,
        -1.2,
        1.4,
      );
      drag = [e.clientX, e.clientY];
      dirty = true;
      return;
    }
    if (e.buttons) return;
    let obj = pick(e);
    canvas.style.cursor = obj ? "pointer" : "grab";
    hover(
      obj
        ? { f: obj.userData, role: obj.role, x: e.clientX, y: e.clientY }
        : null,
    );
  };
  canvas.onpointerleave = () => hover(null);
  canvas.onpointercancel = () => {
    drag = null;
  };
  canvas.onpointerup = (e) => {
    drag = null;
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) {
      hover(null);
      const picked = pick(e);
      const file = picked?.userData;
      if (streetMode()) {
        if (file) visit(file, picked.role?.floor);
      } else onPick(file || null);
    }
  };
  let flight,
    spin = false,
    mode = "city",
    scope = null,
    allowed = null,
    dirty = true;
  controls.addEventListener("start", () => {
    flight = null;
  });
  const distance = Math.max(85, (W + D) * 1.2);
  function fly(f, dir, instant = false) {
    const focus = f ? spots.get(f.path).roof : null;
    const box = new T.Box3();
    if (dir)
      for (const item of groups.get(dir) || [])
        box.expandByPoint(spots.get(item.path).roof);
    let target = focus
      ? focus.clone()
      : dir && !box.isEmpty()
        ? box.getCenter(new T.Vector3())
        : new T.Vector3(0, topHeight * 0.38, 0);
    if (focus || dir) target.y *= 0.61;
    let zoom = 1;
    if (focus || dir) {
      const span = focus
        ? Math.max(9, focus.y + 4)
        : Math.max(15, box.getSize(new T.Vector3()).length() + 9);
      zoom = T.MathUtils.clamp(
        Math.min(camera.top * 1.4, (camera.right - camera.left) * 0.78) / span,
        1,
        32,
      );
    }
    const offset =
      mode === "map"
        ? new T.Vector3(0, 1, 0.0001)
        : new T.Vector3(40, focus ? 80 : 47, 55);
    const to = offset.normalize().multiplyScalar(distance).add(target);
    const wide = el.clientWidth > 850;
    const x =
      focus && wide ? Math.min(140, el.clientWidth * 0.12) : wide ? -114 : 0;
    const y = focus && !wide ? el.clientHeight * 0.21 : wide ? 20 : 12;
    flight = {
      begin: performance.now(),
      duration:
        instant || matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 1
          : 580,
      pos: camera.position.clone(),
      to,
      from: controls.target.clone(),
      target,
      zoom,
      old: camera.zoom,
      x,
      y,
      ox: camera.view.offsetX,
      oy: camera.view.offsetY,
    };
    dirty = true;
  }
  function resize() {
    dirty = true;
    const w = el.clientWidth,
      h = el.clientHeight,
      wide = w > 850,
      margin = wide ? 265 : 0;
    const scale = Math.max(
      ((W + D) * 0.77) / (w - margin - (wide ? 90 : 22)),
      ((W + D) * 0.435 + topHeight) / Math.max(120, h - (wide ? 165 : 220)),
    );
    camera.left = (-w * scale) / 2;
    camera.right = -camera.left;
    camera.top = (h * scale) / 2;
    camera.bottom = -camera.top;
    camera.setViewOffset(w, h, -margin * 0.43, wide ? 20 : 12, w, h);
    camera.updateProjectionMatrix();
    street.aspect = w / h;
    street.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  const topHeight = Math.min(10, 3 + n * 1.85) * 0.77;
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  function reset() {
    flight = null;
    camera.position.set(40, 47, 55).normalize().multiplyScalar(distance);
    camera.zoom = 1;
    controls.target.set(0, topHeight * 0.38, 0);
    resize();
    controls.update();
  }
  reset();
  const carMat = new T.MeshBasicMaterial({ color: 0xff36af });
  const duration = (events.at(-1)?.ms || 0) + 1400;
  events.forEach((e) => {
    const m = new T.Mesh(cube, carMat);
    m.scale.set(0.34, 0.31, 0.64);
    scene.add(m);
    const roof = new T.Mesh(cube, new T.MeshBasicMaterial({ color: 0xffffff }));
    roof.position.y = 0.59;
    roof.scale.set(0.78, 0.38, 0.56);
    m.add(roof);
    cars.push({
      m,
      curve: route(spots.get(e.from), spots.get(e.to)),
      ms: e.ms,
    });
  });
  function tint(f, subset) {
    const neighbors = f
      ? new Set([
          f.path,
          ...f.deps,
          ...files.filter((o) => o.deps.includes(f.path)).map((o) => o.path),
        ])
      : subset;
    const muted = new T.Color(0xc1cbd2),
      glass = new T.Color(0x9aaab6);
    for (const t of towers) {
      const dim = neighbors && !neighbors.has(t.f.path);
      for (let i = t.index; i < t.end; i++) {
        const c = objects[i][6];
        mesh.setColorAt(
          i,
          dim
            ? c === 0x244357 || c === 0x2a485b
              ? glass
              : muted
            : new T.Color(c),
        );
      }
    }
    mesh.instanceColor.needsUpdate = true;
  }
  controls.addEventListener("change", () => (dirty = true));
  let lastDraw = 0,
    lastHour = -1,
    lifeEnabled;
  renderer.setAnimationLoop((t) => {
    const ratio = world.lowPower ? 0.75 : Math.min(devicePixelRatio, 1.75);
    if (renderer.getPixelRatio() !== ratio) {
      renderer.setPixelRatio(ratio);
      dirty = true;
    }
    const dt = Math.min(0.06, (t - lastTime) / 1000);
    lastTime = t;
    if (inside || world.freeze) return;
    if (streetMode() && document.querySelector(".shade,.clockPanel")) {
      release();
      player.park();
    }
    const actors = life.step(
      dt,
      player.started
        ? {
            x: player.pos.x,
            z: player.pos.z,
            angle: player.heading,
            auto: !!auto,
          }
        : null,
    );
    if (mode === "drive") {
      const command = auto?.tick(dt, actors);
      if (command) report(command.status);
      player.tick(
        dt,
        keys,
        street,
        hitBoxes,
        Math.max(0, -Math.sin(((world.hour - 6) * Math.PI) / 12)),
        command,
      );
      dirty = true;
    }
    if (streetMode()) updateHud(t);
    if (mode === "walk") {
      const input = (k, a) => Number(keys.has(k) || keys.has(a));
      const turn = input("ArrowLeft") - input("ArrowRight");
      const forward = input("KeyW", "ArrowUp") - input("KeyS", "ArrowDown");
      const side = input("KeyD") - input("KeyA");
      if (keys.size) {
        dirty = true;
        yaw += turn * dt * 1.7;
        const p = street.position;
        const dx = (side * Math.cos(yaw) - forward * Math.sin(yaw)) * dt * 4;
        const dz = (-side * Math.sin(yaw) - forward * Math.cos(yaw)) * dt * 4;
        const free = (x, z) =>
          Math.abs(x) < W / 2 + 2 &&
          Math.abs(z) < D / 2 + 2 &&
          !hitBoxes.some(
            (o) =>
              Math.abs(o.position.x - x) < o.scale.x / 2 + 0.11 &&
              Math.abs(o.position.z - z) < o.scale.z / 2 + 0.11,
          );
        if (free(p.x + dx, p.z)) p.x += dx;
        if (free(p.x, p.z + dz)) p.z += dz;
      }
      const onRoad =
        Math.min(
          (street.position.x + W / 2 + 9) % 9,
          (street.position.z + D / 2 + 9) % 9,
          9 - ((street.position.x + W / 2 + 9) % 9),
          9 - ((street.position.z + D / 2 + 9) % 9),
        ) < 0.7;
      street.position.y = T.MathUtils.damp(
        street.position.y,
        onRoad ? 0.61 : 0.68,
        14,
        dt,
      );
      street.rotation.set(pitch, yaw, 0, "YXZ");
      street.updateMatrixWorld();
    }
    if (flight) {
      const a = flight,
        q = Math.min(1, Math.max(0, (t - a.begin) / a.duration)),
        v = q * q * (3 - 2 * q);
      camera.position.lerpVectors(a.pos, a.to, v);
      controls.target.lerpVectors(a.from, a.target, v);
      camera.zoom = T.MathUtils.lerp(a.old, a.zoom, v);
      const w = el.clientWidth,
        h = el.clientHeight;
      camera.setViewOffset(
        w,
        h,
        T.MathUtils.lerp(a.ox, a.x, v),
        T.MathUtils.lerp(a.oy, a.y, v),
        w,
        h,
      );
      controls.update();
      dirty = true;
      if (q === 1) flight = null;
    } else if (spin) {
      controls.update();
      dirty = true;
    }
    const elapsed = lastDraw ? Math.min(0.5, (t - lastDraw) / 1000) : 0;
    if (
      !dirty &&
      !traffic &&
      lifeEnabled === world.life &&
      world.hour === lastHour
    ) {
      if (!world.life && !world.running) return;
      if (t - lastDraw < (world.life ? (files.length > 350 ? 65 : 30) : 100))
        return;
    }
    lastDraw = t;
    if (world.running) world.hour = (world.hour + (elapsed * 24) / 180) % 24;
    signage.tick(streetMode(), street, goal, t);
    badge.tick(goal, t, world.playing && !arrival);
    const night = light(streetMode(), street);
    life.tick(elapsed, night, player.car.visible ? player.pos : null);
    lastHour = world.hour;
    lifeEnabled = world.life;
    dirty = false;
    camera.updateMatrixWorld();
    pin.hidden = !selected;
    if (selected) {
      const v = spots.get(selected.path).roof.clone().project(camera);
      pin.style.left = ((v.x + 1) * el.clientWidth) / 2 + "px";
      pin.style.top = ((1 - v.y) * el.clientHeight) / 2 + "px";
      pin.textContent = selected.path.split("/").pop();
    }
    let taken = [];
    for (let { tag, anchor, dir } of labels) {
      let v = anchor.clone().project(camera),
        x = ((v.x + 1) * el.clientWidth) / 2,
        y = ((1 - v.y) * el.clientHeight) / 2;
      const hide =
        streetMode() ||
        selected ||
        show ||
        scope ||
        x < 25 ||
        x > el.clientWidth - 25 ||
        y < 35 ||
        y > el.clientHeight ||
        (allowed && !groups.get(dir).some((f) => allowed.has(f.path))) ||
        taken.some((p) => Math.abs(p.x - x) < 108 && Math.abs(p.y - y) < 45);
      tag.style.display = hide ? "none" : "block";
      tag.style.left = x + "px";
      tag.style.top = y + "px";
      if (!hide) taken.push({ x, y });
    }
    for (let { m, curve, ms } of cars) {
      const u = (((t - start) % duration) - ms) / 1300;
      m.visible = traffic && u >= 0 && u < 1;
      if (m.visible) {
        m.position.copy(curve.getPoint(u));
        m.position.y += 0.2;
        m.lookAt(
          curve.getPoint(Math.min(1, u + 0.01)).add(new T.Vector3(0, 0.2, 0)),
        );
      }
    }
    renderer.render(scene, streetMode() ? street : camera);
  });
  return {
    update(f, s, tr, dir, map, orbit, subset) {
      const changed = f !== selected || dir !== scope || mode !== map;
      scope = dir;
      const prior = mode;
      mode = f && (map === "walk" || map === "drive") ? "city" : map;
      controls.enabled = !streetMode();
      guidance.visible = !!goal && streetMode();
      player.car.visible =
        mode === "drive" || (mode === "walk" && player.started);
      if (prior !== mode) {
        release();
        player.park();
        lastHud = -1;
      }
      if (streetMode()) {
        flight = null;
        if (mode === "walk" && prior !== "walk") {
          if (prior === "drive") {
            street.position.copy(player.pos);
            street.position.y = 0.61;
            yaw = player.heading;
            pitch = -0.13;
            for (const sign of [1, -1]) {
              const dx = Math.cos(yaw) * sign * 0.79,
                dz = -Math.sin(yaw) * sign * 0.79;
              if (
                Math.abs(player.pos.x + dx) < W / 2 &&
                Math.abs(player.pos.z + dz) < D / 2
              ) {
                street.position.x += dx;
                street.position.z += dz;
                yaw += sign * 1.03;
                break;
              }
            }
          } else place();
        }
      }
      spin = orbit && !f && map === "city";
      controls.autoRotate = spin;
      controls.autoRotateSpeed = 0.72;
      if (changed && !streetMode()) fly(f, dir);
      if (f !== selected || allowed !== subset) tint(f, subset);
      allowed = subset;
      selected = f;
      show = s;
      dirty = true;
      if (tr && !traffic) start = performance.now();
      traffic = tr;
      routes.forEach(
        ({ line, a, b }) =>
          (line.visible = f
            ? a === f.path || b === f.path
            : s && (!subset || subset.has(a) || subset.has(b))),
      );
      marker.visible = !!f;
      if (f)
        marker.setFromObject(hitBoxes.find((o) => o.userData.path === f.path));
    },
    togglePilot,
    navigate(hit) {
      disengage();
      const tower = hitBoxes.find((o) => o.userData === hit?.file);
      goal = tower
        ? { ...destination(tower.position, W, D), file: hit.file }
        : null;
      arrival = false;
      if (goal) {
        outlineGPS.setFromObject(tower);
        stopMark.position.set(goal.stop.x, 0.232, goal.stop.z);
      }
      guidance.visible = !!goal && streetMode();
      lastHud = -100;
      dirty = true;
    },
    enter: visit,
    park() {
      player.park();
      release();
    },
    resetCar() {
      player.reset();
      release();
    },
    interior(value) {
      inside = value;
      dirty = true;
      release();
      player.park();
    },
    move(k, pressed) {
      if (pressed) {
        disengage();
        keys.add(k);
      } else keys.delete(k);
    },
    reset() {
      fly(selected, scope);
    },
    zoom(k) {
      flight = null;
      camera.zoom = T.MathUtils.clamp(camera.zoom * k, 0.28, 36);
      camera.updateProjectionMatrix();
      dirty = true;
    },
    destroy() {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", release);
      ro.disconnect();
      controls.dispose();
      renderer.setAnimationLoop(null);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      signage.dispose();
      badge.dispose();
      life.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      el.replaceChildren();
    },
  };
}
