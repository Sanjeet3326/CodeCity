import { overlaps } from "./autopilot.mjs";
const tau = Math.PI * 2;
// A rounded block perimeter, parametrised by distance to maintain a steady speed.
function around(cx, cz, r, corner, s, reverse) {
  const straight = 2 * (r - corner),
    quarter = straight + (corner * Math.PI) / 2;
  const side = Math.floor(s / quarter) % 4,
    u = s % quarter;
  const turn = Math.max(0, (u - straight) / corner);
  const a = (side * Math.PI) / 2,
    cs = Math.cos(a),
    sn = Math.sin(a);
  const x = r - corner + corner * Math.cos(turn),
    z = corner - r + Math.min(u, straight) + corner * Math.sin(turn);
  return [
    cx + x * cs - z * sn,
    cz + x * sn + z * cs,
    (reverse ? Math.PI : 0) - a - turn,
  ];
}

function pose(o, t) {
  if (o.cross) {
    const cycle = (t + 3.2 + o.phase * 2.7) % 12;
    const sign = cycle < 6 ? 1 : -1;
    const offset = (Math.min(2, (cycle % 6) * 0.65) - 1) * sign;
    return {
      x: o.x + (o.cross === "x" ? offset : 0),
      z: o.z + (o.cross === "z" ? offset : 0),
      angle: (o.cross === "x" ? Math.PI / 2 : 0) + (sign < 0 ? Math.PI : 0),
      s: offset,
    };
  }
  const reverse = !o.car && o.id % 2 === 1;
  const r = o.car ? 4.17 : reverse ? 3.49 : 3.29,
    corner = o.car ? 0.69 : 0.29;
  const length = 8 * (r - corner) + tau * corner;
  const s =
    (o.phase * length +
      (((reverse ? -1 : 1) * o.speed * t) % length) +
      length) %
    length;
  const [x, z, angle] = around(o.x, o.z, r, corner, s, reverse);
  return { x, z, angle, s };
}
export function trafficModel(defs) {
  const actors = defs.map((o) => ({
    ...pose(o, 0),
    car: o.car,
    id: o.id,
    def: o,
    t: 0,
    vx: 0,
    vz: 0,
  }));
  const cars = actors.filter((a) => a.car);
  const crossings = actors.filter((a) => a.def.cross);
  function move(a, dt) {
    const q = pose(a.def, a.t + dt);
    a.vx = dt ? (q.x - a.x) / Math.abs(dt) : 0;
    a.vz = dt ? (q.z - a.z) / Math.abs(dt) : 0;
    Object.assign(a, q);
    a.t += dt;
  }
  function step(dt, player) {
    for (const a of actors)
      if (!a.car) {
        const q = pose(a.def, a.t + dt);
        // Commit to a crossing only if both lanes have room to stop.
        const entering =
          a.def.cross && Math.abs(a.s) > 0.96 && Math.abs(q.s) <= 0.96;
        const inZone = (c) =>
          Math.abs(a.def.cross === "x" ? c.z - a.def.z : c.x - a.def.x) <
            0.96 &&
          Math.abs(a.def.cross === "x" ? c.x - a.def.x : c.z - a.def.z) < 0.92;
        const stop =
          entering && ((player && inZone(player)) || cars.some(inZone));
        move(a, stop ? 0 : dt);
        a.crossing = !!a.def.cross && Math.abs(a.s) <= 0.96;
      }
    for (const c of cars) {
      const q = pose(c.def, c.t + dt);
      // Other drivers queue behind a stopped car and give way at crossings.
      const ahead =
        player &&
        (player.x - c.x) * Math.sin(c.angle) +
          (player.z - c.z) * Math.cos(c.angle) >
          0;
      const closing =
        player && ahead && overlaps(player, { ...q, car: true }, 0.105);
      const stop =
        closing ||
        crossings.some(
          (a) =>
            a.crossing &&
            Math.abs(a.def.cross === "x" ? q.z - a.def.z : q.x - a.def.x) <
              0.85 &&
            Math.abs(a.def.cross === "x" ? q.x - a.def.x : q.z - a.def.z) <
              0.86,
        ) ||
        cars.some(
          (a) =>
            a !== c &&
            a.def.x === c.def.x &&
            a.def.z === c.def.z &&
            overlaps(q, a, 0.13) &&
            Math.hypot(a.x - q.x, a.z - q.z) < Math.hypot(a.x - c.x, a.z - c.z),
        );
      // At a blocked merge give the turning car room, but never back into a queue.
      if (closing && player.auto) c.yieldTime = 0.65;
      if (player?.auto && c.yieldTime > 0) {
        c.yieldTime -= dt;
        const back = pose(c.def, c.t - dt * 0.54);
        if (
          !cars.some((a) => a !== c && overlaps(back, a, 0.1)) &&
          !crossings.some((a) => overlaps(back, a, 0.08)) &&
          Math.hypot(player.x - back.x, player.z - back.z) >
            Math.hypot(player.x - c.x, player.z - c.z)
        ) {
          move(c, -dt * 0.54);
          continue;
        }
      }
      move(c, stop ? 0 : dt);
    }
    return actors;
  }
  return { step, actors };
}
