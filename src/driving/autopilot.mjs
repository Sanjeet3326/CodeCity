import { routeTo } from "./gps.mjs";
const dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const mix = (a, b, t) => ({
  x: a.x + (b.x - a.x) * t,
  z: a.z + (b.z - a.z) * t,
});
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const direction = (a, b) => Math.atan2(a.x - b.x, a.z - b.z);
const shift = (p, d, x, z) => ({ x: p.x + d * x, z: p.z + d * z });

// Follow the right lane of each GPS segment, rounding the corners at junctions.
function lanePath(position, route, goal) {
  const points = [{ x: position.x, z: position.z }];
  function append(p) {
    if (dist(p, points.at(-1)) > 0.00001) points.push(p);
  }
  const lanes = [];
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1],
      b = route[i],
      dx = Math.sign(b.x - a.x),
      dz = Math.sign(b.z - a.z);
    const offset = (v, roads) =>
      v === roads[0] ? -0.38 : v === roads.at(-1) ? 0.38 : 0;
    const x = a.x + offset(a.x, goal.xs) - dz * 0.33,
      z = a.z + offset(a.z, goal.zs) + dx * 0.33;
    lanes.push({ x, z, dx, dz });
  }
  if (!lanes.length) return points;
  const corners = [position];
  for (let i = 1; i < lanes.length; i++) {
    const a = lanes[i - 1],
      b = lanes[i];
    corners.push(a.dx ? { x: b.x, z: a.z } : { x: a.x, z: b.z });
  }
  const last = lanes.at(-1);
  corners.push(
    last.dx ? { x: goal.stop.x, z: last.z } : { x: last.x, z: goal.stop.z },
  );
  for (let i = 0; i < lanes.length; i++) {
    const u = lanes[i],
      end = corners[i + 1];
    if (!i) {
      const d = Math.min(1.55, dist(position, end) * 0.38);
      const join = {
        x: u.dx ? position.x + u.dx * d : u.x,
        z: u.dz ? position.z + u.dz * d : u.z,
      };
      if (dist(join, end) < dist(position, end)) append(join);
    }
    if (i === lanes.length - 1) {
      append(end);
      break;
    }
    const v = lanes[i + 1];
    const r = Math.min(
      0.88,
      dist(points.at(-1), end) * 0.65,
      dist(end, corners[i + 2]) * 0.4,
    );
    const from = shift(end, -r, u.dx, u.dz),
      to = shift(end, r, v.dx, v.dz);
    append(from);
    for (let k = 1; k <= 12; k++) {
      const t = k / 12;
      append(mix(mix(from, end, t), mix(end, to, t), t));
    }
  }
  return points;
}

// Capsule footprints distinguish vehicles in adjacent lanes.
export function overlaps(a, b, pad = 0) {
  const reach = (b.car ? 1.14 : 0.68) + pad;
  if (Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach) return false;
  const ax = 0.28 * Math.sin(a.angle),
    az = 0.28 * Math.cos(a.angle);
  const bx = b.car ? 0.254 * Math.sin(b.angle) : 0,
    bz = b.car ? 0.254 * Math.cos(b.angle) : 0;
  const rr = ((b.car ? 0.474 : 0.36) + pad) ** 2;
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      if (
        (a.x + i * ax - b.x - j * bx) ** 2 +
          (a.z + i * az - b.z - j * bz) ** 2 <
        rr
      )
        return true;
    }
  return false;
}

export function pilot(position, heading, goal) {
  const gps = routeTo(position, heading, goal);
  const path = lanePath(position, gps.path, goal);
  let length = 0;
  const ends = [0];
  for (let i = 1; i < path.length; i++)
    ends.push((length += dist(path[i - 1], path[i])));
  function at(s) {
    let i = 1;
    while (i < ends.length - 1 && ends[i] < s) i++;
    if (!length) return { ...path[0], angle: heading };
    const a = path[i - 1],
      b = path[i];
    return {
      ...mix(a, b, clamp((s - ends[i - 1]) / (ends[i] - ends[i - 1]), 0, 1)),
      angle: direction(a, b),
    };
  }
  let progress = 0,
    speed = 0,
    angle = heading;
  function tick(dt, actors) {
    const p = at(progress),
      left = length - progress;
    const near = actors.filter(
      (a) => Math.abs(a.x - p.x) < 5 && Math.abs(a.z - p.z) < 5,
    );
    const desired = at(progress + 0.1).angle;
    const delta = wrap(desired - angle);
    const turning = Math.abs(delta) > 0.36;
    const bend = Math.abs(wrap(at(progress + 1.2).angle - p.angle));
    let limit = Math.min(3.55, Math.sqrt(7 * left), bend > 0.18 ? 1.33 : 3.55);
    let status = turning
      ? "Turning"
      : bend > 0.18
        ? "Approaching turn"
        : "Following GPS";
    if (turning) limit = 0;
    // Forecast occupied space over the braking distance, including cross traffic.
    for (let d = 0.08; d <= Math.min(3.25, left + 0.08); d += 0.1) {
      const ahead = at(progress + d);
      const eta = Math.min(1.4, d / Math.max(1.4, speed));
      const actor = near.find(
        (a) =>
          (a.crossing &&
            Math.abs(
              a.def.cross === "x" ? ahead.z - a.def.z : ahead.x - a.def.x,
            ) < 0.8 &&
            Math.abs(
              a.def.cross === "x" ? ahead.x - a.def.x : ahead.z - a.def.z,
            ) < 0.82) ||
          overlaps(ahead, a, 0.07) ||
          overlaps(
            ahead,
            { ...a, x: a.x + eta * a.vx, z: a.z + eta * a.vz },
            0.04,
          ),
      );
      if (!actor) continue;
      const gap = Math.max(0, d - 0.29);
      const safe = Math.sqrt(7 * gap);
      if (safe < limit || gap === 0) {
        status = actor.car ? "Yielding to traffic" : "Waiting for pedestrian";
        limit = Math.min(limit, safe);
      }
      break;
    }
    const prior = speed;
    speed = Math.min(limit, clamp(limit, speed - 5 * dt, speed + 2.8 * dt));
    if (speed < 0.001) speed = 0;
    const next = Math.min(length, progress + speed * dt);
    const proposed = at(next);
    const newAngle = angle + clamp(wrap(desired - angle), -dt * 3.8, dt * 3.8);
    const blocked = near.find((a) =>
      overlaps({ ...proposed, angle: newAngle }, a, 0.018),
    );
    if (!blocked) {
      angle = newAngle;
      progress = next;
    } else {
      speed = 0;
      status = blocked.car ? "Yielding to traffic" : "Waiting for pedestrian";
    }
    const pose = at(progress);
    return {
      ...pose,
      angle,
      speed,
      braking: speed < prior,
      steer: clamp(delta * 2, -1, 1),
      status,
      done: progress >= length - 0.01,
    };
  }
  return { tick, path };
}

// Select an open starting gap even when traffic was already running in the city view.
export function startPose(W, D, actors) {
  const avenue = (W / 9) % 2 === 1 ? 4.5 : 0;
  for (const offset of [0.33, 0, -0.33]) {
    for (let back = 3.25; back < 8; back += 0.3) {
      const p = { x: avenue + offset, z: D / 2 - back, angle: 0 };
      if (actors.every((a) => !overlaps(p, a, 0.12))) return p;
    }
  }
  return { x: avenue, z: D / 2 - 1.65, angle: 0 };
}
