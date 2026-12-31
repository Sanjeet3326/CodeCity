import * as T from "three";

import { trafficModel } from "../driving/traffic.mjs";
export function streetLife(scene, blocks, n, W, D, box, world) {
  const paint = [
    0xf5ad32, 0xeeeae4, 0x256298, 0xc23f36, 0x769594, 0x344157, 0xf6ede0,
  ];
  const shirts = [0x3274b8, 0xffb02f, 0xd55b48, 0x835683, 0x279d90, 0xf7eae1];
  const skin = [0x8d5033, 0xefba8f, 0xc08460, 0x6e3928];
  const charcoal = 0x253343;
  const materials = [
    new T.MeshStandardMaterial({ roughness: 0.68 }),
    new T.MeshBasicMaterial(),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  ];
  const cube = new T.BoxGeometry(),
    wheel = new T.CylinderGeometry(0.5, 0.5, 1, 12).rotateZ(Math.PI / 2),
    round = new T.IcosahedronGeometry(0.5, 1);
  const pools = [],
    actors = [],
    bulbs = [],
    leaves = [];
  let seed = 93;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const count = blocks.length;
  const byPath = new Map(
    blocks.flatMap((block) => block.list.map((f) => [f.path, f])),
  );
  blocks.forEach(({ list }, i) => {
    const imports = list.flatMap((f) =>
      f.deps
        .filter((path) => byPath.has(path))
        .map((path) => ({ from: f, to: byPath.get(path) })),
    );
    const symbols = list.flatMap((f) =>
      f.functions.map((line, floor) => ({ file: f, floor, line })),
    );
    const firstActor = actors.length;
    const x = ((i % n) + 0.5) * 9 - W / 2,
      z = (Math.floor(i / n) + 0.5) * 9 - D / 2;
    for (const sign of [-1, 1]) {
      for (const axis of [0, 1]) {
        const dx = axis ? sign : 0,
          dz = axis ? 0 : sign;
        const px = x + dx * 3.71 - dz * 2.87,
          pz = z + dz * 3.71 + dx * 2.87;
        const pole = 0x263647;
        box(px, 0.92, pz, 0.045, 1.37, 0.045, pole);
        box(px, 0.37, pz, 0.098, 0.25, 0.098, pole);
        box(
          px + dx * 0.19,
          1.6,
          pz + dz * 0.19,
          0.06 + Math.abs(dx) * 0.4,
          0.05,
          0.06 + Math.abs(dz) * 0.4,
          pole,
        );
        const lx = px + dx * 0.43,
          lz = pz + dz * 0.43;
        box(
          lx,
          1.59,
          lz,
          0.14 + Math.abs(dx) * 0.19,
          0.06,
          0.14 + Math.abs(dz) * 0.19,
          0x152436,
        );
        bulbs.push([
          lx,
          1.551,
          lz,
          0.125 + Math.abs(dx) * 0.17,
          0.028,
          0.125 + Math.abs(dz) * 0.17,
          imports.length ? 0xffe4a2 : 0xaee5fa,
        ]);
        pools.push([lx, 0.215, lz, 2.45, 0.01, 2.45, 0xffad56]);
        const tx = x + dx * 3.7 + dz * 1.52,
          tz = z + dz * 3.7 - dx * 1.52;
        box(tx, 0.49, tz, 0.075, 0.57, 0.075, 0x714932);
        const height =
          0.78 +
          Math.min(0.42, Math.log2(1 + symbols.length) * 0.055) +
          random() * 0.05;
        leaves.push(
          [tx, height, tz, 0.53, 0.73, 0.53, 0x317455],
          [tx + 0.1, height + 0.19, tz + 0.04, 0.43, 0.54, 0.45, 0x529955],
          [tx - 0.14, height + 0.12, tz - 0.08, 0.4, 0.48, 0.4, 0x418854],
        );
      }
    }
    if (i % Math.ceil(count / 100) !== 0) return;
    if (x + 9 < W / 2)
      actors.push({
        x: x + 4.5,
        z: z + 2.32,
        cross: "x",
        id: 5000 + i,
        phase: (i * 0.381 + 0.43) % 1,
      });
    if (z + 9 < D / 2)
      actors.push({
        x: x - 2.38,
        z: z + 4.5,
        cross: "z",
        id: 7000 + i,
        phase: (i * 0.243 + 0.82) % 1,
      });
    const speed = 1.48 + random() * 0.54;
    for (let j = 0; j < 3; j++)
      actors.push({
        x,
        z,
        car: true,
        phase: (j / 3 + i * 0.217 + 0.04) % 1,
        speed,
        id: i * 3 + j,
      });
    for (let j = 0; j < 7; j++)
      actors.push({
        x,
        z,
        car: false,
        phase: (j / 7 + i * 0.091 + random() * 0.05) % 1,
        speed: 0.28 + (i % 3) * 0.025,
        id: i * 7 + j,
      });
    for (let j = firstActor; j < actors.length; j++) {
      const d = actors[j],
        idx = j - firstActor;
      const link = imports.length ? imports[d.id % imports.length] : null;
      const person = symbols.length ? symbols[d.id % symbols.length] : null;
      const fallback = list[idx % list.length];
      const file = (d.car ? link?.to : person?.file) || fallback;
      const floor = d.car ? 0 : (person?.floor ?? 0);
      const label = d.car
        ? link
          ? "Import · " +
            link.from.path.split("/").pop() +
            " → " +
            file.path.split("/").pop()
          : "Module · " + file.path.split("/").pop()
        : person
          ? file.symbols[floor] + " · L" + person.line
          : "Source file";
      d.role = { file, floor, label };
    }
  });
  const tmp = new T.Object3D(),
    color = new T.Color();
  function batch(geometry, material, max, staticItems) {
    const mesh = new T.InstancedMesh(geometry, material, max);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    if (staticItems) for (const item of staticItems) part(mesh, ...item);
    else mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return mesh;
  }
  function part(m, x, y, z, w, h, d, c, angle = 0, tilt = 0) {
    tmp.position.set(x, y, z);
    tmp.rotation.set(tilt, angle, 0, "YXZ");
    tmp.scale.set(w, h, d);
    tmp.updateMatrix();
    m.setMatrixAt(m.count, tmp.matrix);
    m.setColorAt(m.count++, color.set(c));
  }
  const lamps = batch(cube, materials[1], bulbs.length, bulbs);
  const trees = batch(round, materials[0], leaves.length, leaves);
  trees.castShadow = true;
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 64;
  const ctx = sprite.getContext("2d"),
    g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.38, "#ffffff86");
  g.addColorStop(1, "#ffffff00");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new T.CanvasTexture(sprite);
  materials[2].map = texture;
  const plane = new T.PlaneGeometry().rotateX(-Math.PI / 2);
  batch(plane, materials[2], pools.length, pools);
  const halo = new T.MeshBasicMaterial({
    map: texture,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const glow = batch(new T.PlaneGeometry(), halo, bulbs.length * 2);
  for (const [x, y, z] of bulbs)
    for (const a of [0, Math.PI / 2])
      part(glow, x, y, z, 0.58, 0.58, 1, 0xffcd79, a);
  const lit = new T.MeshBasicMaterial();
  const bodies = batch(cube, materials[0], actors.length * 14);
  const tyres = batch(wheel, materials[0], actors.length * 3);
  const heads = batch(round, materials[0], actors.length * 3);
  const lights = batch(cube, lit, actors.length * 2);
  const beams = batch(plane, materials[2], actors.length);
  const shadeMat = new T.MeshBasicMaterial({
    color: 0x151723,
    transparent: true,
    opacity: 0.65,
    map: texture,
    depthWrite: false,
  });
  const shadows = batch(plane, shadeMat, actors.length);
  const moving = [bodies, tyres, heads, lights, beams, shadows];
  const model = trafficModel(actors);
  let enabled;
  function tick(dt, night, player) {
    materials[2].opacity = night * 0.9;
    halo.opacity = night * 0.88;
    lamps.material.color.setScalar(0.58 + night * 1.8);
    lit.color.setScalar(0.68 + night * 1.6);
    if (enabled !== world.life) {
      enabled = world.life;
      moving.forEach((m) => (m.visible = enabled));
    }
    if (!enabled) return;
    moving.forEach((m) => (m.count = 0));
    for (const { x: px, z: pz, angle: a, id, car, s, def } of model.actors) {
      const sin = Math.sin(a),
        cos = Math.cos(a);
      function add(mesh, l, y, b, w, h, d, c, tilt = 0) {
        part(
          mesh,
          px + cos * l + sin * b,
          y + (car ? 0.17 : def.cross && Math.abs(s) < 0.69 ? -0.064 : 0),
          pz - sin * l + cos * b,
          w,
          h,
          d,
          c,
          a,
          tilt,
        );
      }
      if (car) {
        const c = paint[def.role.file.score % paint.length],
          suv = id % 4 === 0;
        add(shadows, 0, 0.041, 0, 0.81, 0.01, 1.38, 0xffffff);
        add(bodies, 0, 0.157, 0, 0.4, 0.145, 0.88, c);
        add(bodies, 0, 0.255, -0.046, 0.35, 0.104, suv ? 0.61 : 0.49, 0x152c40);
        add(bodies, 0, 0.322, -0.046, 0.36, 0.041, suv ? 0.62 : 0.48, c);
        add(
          bodies,
          0,
          0.266,
          suv ? 0.254 : 0.2,
          0.34,
          0.114,
          0.04,
          0x548097,
          -0.34,
        );
        add(bodies, 0, 0.115, 0.442, 0.26, 0.048, 0.012, charcoal);
        for (let k of [-1, 1]) {
          add(bodies, 0.177 * k, 0.254, -0.068, 0.019, 0.12, 0.028, c);
          add(bodies, 0.204 * k, 0.24, 0.146, 0.062, 0.035, 0.048, c);
          for (const wheelZ of [-0.274, 0.274]) {
            add(tyres, k * 0.194, 0.102, wheelZ, 0.054, 0.168, 0.168, 0x152031);
            add(tyres, k * 0.222, 0.102, wheelZ, 0.006, 0.089, 0.089, 0xb8bdc3);
          }
          add(lights, k * 0.133, 0.18, 0.445, 0.096, 0.047, 0.016, 0xffefc7);
          add(lights, k * 0.133, 0.18, -0.445, 0.096, 0.047, 0.016, 0xff2414);
        }
        add(beams, 0, 0.054, 0.91, 0.97, 0.01, 1.5, 0xfff0bd);
      } else {
        const stride = Math.sin(s * 17) * 0.51,
          bounce = 0.008 * Math.abs(stride),
          top = shirts[def.role.floor % shirts.length],
          face = skin[(id * 3) % 4];
        const pants = id % 3 === 0 ? 0x475772 : 0x273448;
        add(shadows, 0, 0.26, 0, 0.37, 0.01, 0.36, 0xffffff);
        add(bodies, 0, 0.522 + bounce, 0, 0.108, 0.156, 0.07, top);
        add(heads, 0, 0.647 + bounce, 0.005, 0.093, 0.114, 0.098, face);
        add(
          heads,
          0,
          0.682 + bounce,
          -0.006,
          0.103,
          0.074,
          0.105,
          id % 5 === 0 ? 0xa26432 : 0x332527,
        );
        if (id % 3 === 1)
          add(bodies, 0, 0.524, -0.048, 0.081, 0.105, 0.043, 0x61422d);
        for (const side of [-1, 1]) {
          const swing = side * stride;
          add(
            bodies,
            side * 0.028,
            0.368 + bounce,
            Math.sin(swing) * 0.082,
            0.041,
            0.173,
            0.048,
            pants,
            -swing,
          );
          add(
            bodies,
            side * 0.028,
            0.278 + Math.abs(swing) * 0.026,
            Math.sin(swing) * 0.164 + 0.015,
            0.047,
            0.036,
            0.077,
            0x20202a,
          );
          add(
            bodies,
            side * 0.07,
            0.509 + bounce,
            -Math.sin(swing) * 0.077,
            0.034,
            0.144,
            0.039,
            top,
            swing,
          );
          add(
            heads,
            side * 0.07,
            0.436 + bounce,
            -Math.sin(swing) * 0.147,
            0.035,
            0.051,
            0.041,
            face,
          );
        }
      }
    }
    for (const m of moving) {
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
  }
  return {
    tick,
    getActors: () => (world.life ? model.actors : []),
    step(dt, player) {
      return world.life ? model.step(dt, player) : [];
    },
    dispose() {
      texture.dispose();
    },
  };
}
