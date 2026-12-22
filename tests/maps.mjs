// Every phase-1 map must be solvable without climbing, and every address must be reachable by road.
import { load } from './load.mjs';
const { MISSIONS, HOMES, pathCost, parTime, DESTS, isRoad, cityPath, START_CELL, pickClosures } = load('MISSIONS, HOMES, pathCost, parTime, DESTS, isRoad, cityPath, START_CELL, pickClosures'); let bad = 0;
MISSIONS.forEach((m, mi) => {
  const h = HOMES[m.home](), D = pathCost(h, h.start, null, { noClimb: 1 }), err = [], reach = (x, y) => D[y * h.w + x] < 1e8;
  if (h.solid(...h.start)) err.push('start is inside ' + h.at(...h.start)); if (!reach(h.truck.tx - 1, h.truck.ty)) err.push('truck unreachable');
  for (const a of h.acts) { if (['gear', 'bike', 'locker'].includes(a.type) && h.solid(a.x, a.y)) err.push(`${a.type} ${a.k || ''} is inside ${h.at(a.x, a.y)}`); let ok = false; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (reach(a.x + i, a.y + j)) ok = true; if (!ok) err.push(`${a.label || a.type + a.k} unreachable`); }
  for (const n of h.npcs) if (!n.seat && h.solid(n.x, n.y)) err.push(`npc ${n.look} at ${n.x},${n.y} is inside ${h.at(n.x, n.y)}`);
  const d = DESTS[m.dest]; if (!isRoad(...d)) err.push('address is not on a road'); const cl = pickClosures(77 + mi * 13, d, mi === 0 ? 0 : mi < 4 ? 1 : mi < 8 ? 2 : 3), path = cityPath(START_CELL, d, cl); if (!path) err.push('no open route');
  console.log(err.length ? 'FAIL' : 'ok  ', m.id.padEnd(10), `par ${parTime(h)}s, route ${path?.length} cells, ${cl.size} roadworks`, err.join('; ')); bad += err.length;
}); process.exit(bad ? 1 : 0);
