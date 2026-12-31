import { startPose } from "./autopilot.mjs";
import * as T from "three";

// Distances use the same nine-unit block grid as the city.
export function makeCar(scene, W, D, getActors) {
  const car = new T.Group();
  scene.add(car);
  car.visible = false;
  const geo = new T.BoxGeometry();
  const paint = new T.MeshStandardMaterial({
    color: 0xff5527,
    roughness: 0.3,
    metalness: 0.21,
  });
  const glass = new T.MeshStandardMaterial({
    color: 0x16334b,
    roughness: 0.24,
  });
  const black = new T.MeshStandardMaterial({ color: 0x141e2b });
  const chrome = new T.MeshStandardMaterial({
    color: 0xbbc3ca,
    metalness: 0.4,
  });
  const brake = new T.MeshBasicMaterial({ color: 0xff1818 });
  const led = new T.MeshBasicMaterial({ color: 0xfff9d7 });
  function panel(x, y, z, w, h, d, mat, tilt = 0) {
    const o = new T.Mesh(geo, mat);
    o.scale.set(w, h, d);
    o.position.set(x, y, z);
    o.rotation.x = tilt;
    car.add(o);
    return o;
  }
  panel(0, 0.133, 0, 0.438, 0.097, 0.945, black);
  panel(0, 0.196, 0, 0.448, 0.116, 0.94, paint);
  panel(0, 0.259, 0, 0.417, 0.046, 0.79, paint);
  panel(0, 0.32, 0.031, 0.389, 0.125, 0.43, glass);
  panel(0, 0.319, -0.192, 0.391, 0.149, 0.024, glass, -0.64);
  panel(0, 0.317, 0.264, 0.387, 0.152, 0.028, glass, 0.68);
  panel(0, 0.39, 0.032, 0.391, 0.028, 0.399, paint);
  panel(0, 0.213, 0.472, 0.409, 0.068, 0.012, black);
  panel(0, 0.145, 0.478, 0.14, 0.041, 0.008, chrome);
  panel(0, 0.11, 0.483, 0.128, 0.012, 0.01, black);
  panel(0, 0.287, 0.425, 0.466, 0.023, 0.076, black);
  panel(0, 0.287, -0.311, 0.074, 0.008, 0.157, black);
  panel(0, 0.405, 0.03, 0.074, 0.004, 0.398, black);
  panel(0, 0.062, 0, 0.38, 0.008, 0.716, black);
  const wheels = [];
  for (const side of [-1, 1]) {
    panel(0.202 * side, 0.32, 0.044, 0.018, 0.128, 0.032, paint);
    panel(0.235 * side, 0.279, -0.144, 0.06, 0.039, 0.045, paint);
    panel(0.137 * side, 0.218, 0.482, 0.121, 0.031, 0.014, brake);
    panel(0.149 * side, 0.222, -0.475, 0.127, 0.044, 0.02, led);
    panel(0.156 * side, 0.264, 0.419, 0.031, 0.04, 0.026, black);
    panel(0.145 * side, 0.098, 0.478, 0.055, 0.03, 0.019, chrome);
    for (const z of [-0.29, 0.283]) {
      const pivot = new T.Group();
      pivot.position.set(side * 0.211, 0.092, z);
      car.add(pivot);
      for (const [radius, width, mat] of [
        [0.092, 0.057, black],
        [0.055, 0.061, chrome],
        [0.027, 0.065, black],
      ]) {
        const o = new T.Mesh(
          new T.CylinderGeometry(radius, radius, width, 16).rotateZ(
            Math.PI / 2,
          ),
          mat,
        );
        pivot.add(o);
      }
      wheels.push(pivot);
    }
  }
  const glow = new T.PointLight(0xff7146, 0.24, 1.1);
  glow.position.set(0, 0.28, 0.58);
  car.add(glow);
  const lamp = new T.SpotLight(0xffecc1, 3, 4, 0.52, 0.5, 1.4);
  lamp.position.set(0, 0.28, -0.45);
  lamp.target.position.set(0, 0, -1.9);
  car.add(lamp, lamp.target);
  const pos = car.position;
  let angle = 0,
    speed = 0,
    steer = 0,
    started = false;
  function reset() {
    const start = startPose(W, D, getActors());
    pos.set(start.x, 0.184, start.z);
    angle = 0;
    speed = 0;
    steer = 0;
    started = true;
  }
  const grid = (x, width) =>
    Math.abs(T.MathUtils.euclideanModulo(x + width / 2 + 4.5, 9) - 4.5);
  function onRoad(x, z) {
    return (
      Math.abs(x) < W / 2 + 0.43 &&
      Math.abs(z) < D / 2 + 0.43 &&
      Math.min(grid(x, W), grid(z, D)) < 0.486
    );
  }
  function clear(x, z, a) {
    for (const d of [-0.34, 0, 0.34]) {
      if (!onRoad(x + Math.sin(a) * d, z + Math.cos(a) * d)) return false;
    }
    return true;
  }
  function tick(dt, keys, camera, hitBoxes, night, auto) {
    if (!started) reset();
    const held = (a, b) => Number(keys.has(a) || keys.has(b));
    const gas = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown");
    const dir = held("KeyA", "ArrowLeft") - held("KeyD", "ArrowRight");
    const braking = auto ? auto.braking : keys.has("Space") || gas * speed < 0;
    if (auto) {
      pos.set(auto.x, 0.184, auto.z);
      angle = auto.angle;
      speed = auto.speed;
      steer = auto.steer;
    } else {
      speed = T.MathUtils.damp(
        speed,
        keys.has("Space") ? 0 : gas > 0 ? 4.6 : gas < 0 ? -2 : 0,
        braking ? 10 : gas ? 1.55 : 2.8,
        dt,
      );
      if (Math.abs(speed) < 0.018) speed = 0;
      steer = T.MathUtils.damp(steer, dir, 14, dt);
      // Help the car straighten after a turn on narrow roads.
      if (!dir && Math.abs(steer) < 0.16) {
        const aligned = (Math.round(angle / (Math.PI / 2)) * Math.PI) / 2;
        const corrected = T.MathUtils.damp(angle, aligned, 10, dt);
        if (clear(pos.x, pos.z, corrected)) angle = corrected;
      }
      const step = dt / 4;
      for (let i = 0; i < 4; i++) {
        const next =
          angle +
          steer *
            step *
            (speed < 0 ? -1 : 1) *
            Math.min(3.5, 1.8 + Math.abs(speed));
        if (clear(pos.x, pos.z, next)) angle = next;
        else if (dir) {
          const center = (v, width) =>
            Math.round((v + width / 2) / 9) * 9 - width / 2;
          const x = T.MathUtils.damp(pos.x, center(pos.x, W), 6, step);
          const z = T.MathUtils.damp(pos.z, center(pos.z, D), 6, step);
          if (grid(pos.x, W) < 0.55 && clear(x, pos.z, angle)) pos.x = x;
          if (grid(pos.z, D) < 0.55 && clear(pos.x, z, angle)) pos.z = z;
        }
        const x = pos.x - Math.sin(angle) * speed * step,
          z = pos.z - Math.cos(angle) * speed * step;
        if (clear(x, z, angle)) {
          pos.x = x;
          pos.z = z;
        } else speed = 0;
      }
    }
    car.rotation.y = angle;
    for (const wheel of wheels) {
      wheel.rotation.order = "YXZ";
      wheel.rotation.y = wheel.position.z < 0 ? steer * 0.48 : 0;
      wheel.rotation.x -= (speed * dt) / 0.092;
    }
    brake.color.set(braking || speed === 0 ? 0xff5846 : 0xc41122);
    glow.intensity = braking ? 0.45 : 0.09;
    lamp.intensity = night * 2.9;
    const sx = Math.sin(angle),
      sz = Math.cos(angle);
    // Pull the camera in when a corner would put it inside a tower.
    let distance = 1.64;
    for (let d = 0.55; d < 1.64; d += 0.1) {
      if (
        hitBoxes.some(
          (o) =>
            Math.abs(pos.x + sx * d - o.position.x) < o.scale.x / 2 + 0.18 &&
            Math.abs(pos.z + sz * d - o.position.z) < o.scale.z / 2 + 0.18,
        )
      ) {
        distance = d - 0.12;
        break;
      }
    }
    camera.position.set(
      pos.x + distance * sx,
      1.17 + (1.64 - distance) * 0.32,
      pos.z + distance * sz,
    );
    camera.lookAt(pos.x - sx * 0.84, 0.39, pos.z - sz * 0.84);
    camera.updateMatrixWorld();
  }
  return {
    car,
    pos,
    tick,
    reset,
    park() {
      speed = 0;
      steer = 0;
    },
    get started() {
      return started;
    },
    get speed() {
      return Math.round(speed * 15);
    },
    get heading() {
      return angle;
    },
  };
}
