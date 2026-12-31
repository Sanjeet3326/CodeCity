import { pilot, overlaps, startPose } from "../../src/driving/autopilot.mjs";
import { destination, routeTo } from "../../src/driving/gps.mjs";
import { trafficModel } from "../../src/driving/traffic.mjs";
const defs = [];
for (let i = 0; i < 9; i++) {
  const x = ((i % 3) - 1) * 9,
    z = (Math.floor(i / 3) - 1) * 9;
  if (x < 9)
    defs.push({
      x: x + 4.5,
      z: z + 2.32,
      cross: "x",
      id: 5000 + i,
      phase: (i * 0.381 + 0.43) % 1,
    });
  if (z < 9)
    defs.push({
      x: x - 2.38,
      z: z + 4.5,
      cross: "z",
      id: 7000 + i,
      phase: (i * 0.243 + 0.82) % 1,
    });
  for (let j = 0; j < 3; j++)
    defs.push({
      x,
      z,
      car: true,
      phase: (j / 3 + i * 0.217 + 0.04) % 1,
      speed: 1.65,
      id: i * 3 + j,
    });
  for (let j = 0; j < 7; j++)
    defs.push({
      x,
      z,
      car: false,
      phase: (j / 7 + i * 0.091 + 0.02) % 1,
      speed: 0.34,
      id: 7 * i + j,
    });
}
let failures = 0,
  total = 0,
  contacts = 0,
  waiting = 0,
  yielding = 0;
for (let i = 0; i < 81; i++) {
  let p = { x: 4.5, z: 11.85, angle: 0 };
  const target = {
    x: ((Math.floor(i / 9) % 3) - 1) * 9 + ((i % 3) - 1) * 2.23,
    z: (Math.floor(i / 27) - 1) * 9 + ((Math.floor(i / 3) % 3) - 1) * 2.23,
  };
  const goal = destination(target, 27, 27),
    traffic = trafficModel(defs);
  const dt = 0.05;
  for (let k = 0; k < i * 2; k++) traffic.step(0.05, null);
  p = startPose(27, 27, traffic.actors);
  const bot = pilot(p, 0, goal);
  let stopped = 0;
  for (let j = 0; j < 900 && !routeTo(p, p.angle, goal).arrived; j++) {
    const actors = traffic.step(dt, { ...p, auto: true });
    p = bot.tick(dt, actors);
    if (actors.some((a) => overlaps(p, a))) {
      if (contacts % 16 === 0)
        console.log(
          i,
          j,
          p,
          actors.find((a) => overlaps(p, a)),
        );
      contacts++;
    }
    if (p.status.includes("pedestrian")) waiting++;
    if (p.status.includes("traffic")) yielding++;
    if (p.speed === 0) stopped++;
    else stopped = 0;
    if (stopped > 145 || j === 899) {
      failures++;
      if (failures <= 4)
        console.log(
          "stuck",
          i,
          p,
          actors
            .filter((a) => Math.hypot(a.x - p.x, a.z - p.z) < 1.55)
            .map(({ x, z, angle, id, vx, vz }) => [x, z, angle, id, vx, vz]),
        );
      break;
    }
  }
  total++;
}
console.log({ total, failures, contacts, waiting, yielding });

if (total !== 81 || failures || contacts || !waiting || !yielding)
  throw Error("Traffic regression");
