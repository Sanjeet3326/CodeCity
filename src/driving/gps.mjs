// All avenues are continuous on this grid. The outside lanes are inset
// so that the entire car stays on the paved surface at the city boundary.
const roads = (w) =>
  Array.from({ length: 1 + w / 9 }, (_, i) =>
    i === 0 ? -w / 2 + 0.38 : i === w / 9 ? w / 2 - 0.38 : i * 9 - w / 2,
  );
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nearest = (set, x) =>
  set.reduce((a, b) => (Math.abs(a - x) <= Math.abs(b - x) ? a : b));
function simplify(path) {
  const points = [];
  for (const p of path) {
    if (points.length && dist(points.at(-1), p) < 0.0001) continue;
    const a = points.at(-2),
      b = points.at(-1);
    if (a && ((a.x === b.x && b.x === p.x) || (a.z === b.z && b.z === p.z)))
      points.pop();
    points.push(p);
  }
  return points;
}
function heading(a, b) {
  return Math.atan2(a.x - b.x, a.z - b.z);
}
function angle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
export function destination(tower, W, D) {
  const xs = roads(W),
    zs = roads(D);
  const x = nearest(xs, tower.x),
    z = nearest(zs, tower.z);
  const vertical = Math.abs(x - tower.x) <= Math.abs(z - tower.z);
  return {
    xs,
    zs,
    vertical,
    stop: vertical ? { x, z: tower.z } : { x: tower.x, z },
    tower,
  };
}
export function routeTo(p, yaw, goal) {
  const { xs, zs, stop, vertical } = goal;
  const x = nearest(xs, p.x),
    z = nearest(zs, p.z);
  const options = [];
  // A shortest path to a parallel street needs one cross street.
  // Perpendicular streets already share a single intersection.
  function consider(start, via) {
    const path = simplify([start, ...via, stop]);
    const length = path.slice(1).reduce((d, b, i) => d + dist(b, path[i]), 0);
    const turn =
      path.length > 1 ? Math.abs(angle(heading(path[0], path[1]) - yaw)) : 0;
    options.push({
      path,
      length,
      cost: length + dist(start, p) + 0.65 * turn + 0.08 * path.length,
    });
  }
  const dx = Math.abs(x - p.x),
    dz = Math.abs(z - p.z);
  if (dx < 0.57 || dx <= dz) {
    const start = { x, z: p.z };
    if (!vertical) consider(start, [{ x, z: stop.z }]);
    else if (stop.x === x) consider(start, []);
    else
      for (const cross of zs)
        consider(start, [
          { x, z: cross },
          { x: stop.x, z: cross },
        ]);
  }
  if (dz < 0.57 || dz < dx) {
    const start = { x: p.x, z };
    if (vertical) consider(start, [{ x: stop.x, z }]);
    else if (stop.z === z) consider(start, []);
    else
      for (const cross of xs)
        consider(start, [
          { x: cross, z },
          { x: cross, z: stop.z },
        ]);
  }
  const { path, length } = options.reduce((a, b) => (a.cost <= b.cost ? a : b));
  const arrived = dist(p, stop) < 1.22;
  const next = path.length > 2 && dist(path[0], path[1]) < 0.56 ? 1 : 0;
  const first = path[next],
    second = path[next + 1],
    third = path[next + 2];
  const bearing = second ? heading(first, second) : yaw;
  const delta = angle(bearing - yaw);
  const meters = (d) => Math.round(d * 4.2) + " m";
  let instruction = "Continue straight";
  if (arrived) instruction = "Arrived · Press E to enter";
  else if (Math.abs(delta) > 2.35) instruction = "Turn around";
  else if (Math.abs(delta) > 0.55)
    instruction = delta > 0 ? "Turn left" : "Turn right";
  else if (third)
    instruction =
      (angle(heading(second, third) - bearing) > 0 ? "Left" : "Right") +
      " in " +
      meters(dist(first, second));
  else if (length < 4) instruction = "Slow down · Stop at the pin";
  return { path, arrived, instruction, remaining: meters(length) };
}
export function drawRoute(ctx, route, goal, scale) {
  const { path } = route,
    { tower, stop } = goal;
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.beginPath();
  path.forEach((pt) => ctx.lineTo(pt.x, pt.z));
  ctx.strokeStyle = "#082239";
  ctx.lineWidth = 12 / scale;
  ctx.stroke();
  ctx.strokeStyle = "#4deeff";
  ctx.lineWidth = 7 / scale;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(stop.x, stop.z);
  ctx.lineTo(tower.x, tower.z);
  ctx.lineWidth = 3 / scale;
  ctx.strokeStyle = "#ffe36a";
  ctx.setLineDash([3 / scale, 3 / scale]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(tower.x, tower.z, 9 / scale, 0, Math.PI * 2);
  ctx.fillStyle = "#ffd652";
  ctx.fill();
  ctx.strokeStyle = "#162437";
  ctx.stroke();
  ctx.restore();
}
