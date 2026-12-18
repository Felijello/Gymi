import { connectors, corridors, floors, halls, locations, type Floor, type Point, type Room } from './school-plan.js';

type Connector = typeof connectors[number];
interface Node {
  floor: Floor;
  point: Point;
}
interface Edge {
  to: string;
  cost: number;
  stairs?: Connector;
}
export interface GuideStep {
  floor: Floor;
  kind: 'straight' | 'left' | 'right' | 'stairs' | 'arrival';
  title: string;
  detail: string;
  points: Point[];
  room?: Room;
}

const graph = new Map<string, { node: Node; edges: Edge[] }>();
const key = (floor: Floor, point: Point) => floor + ':' + point.join(',');
const equal = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const between = (value: number, a: number, b: number) => value >= Math.min(a, b) && value <= Math.max(a, b);
function register(floor: Floor, point: Point) {
  const id = key(floor, point);
  if (!graph.has(id)) graph.set(id, { node: { floor, point }, edges: [] });
  return id;
}
function connect(a: string, b: string, cost: number, stairs?: Connector) {
  if (a === b) return;
  graph.get(a)!.edges.push({ to: b, cost, stairs });
  graph.get(b)!.edges.push({ to: a, cost, stairs });
}

for (const floor of ['eg', 'og'] as const) {
  const segments = halls[floor];
  const points = segments.flat().concat(
    locations.filter(room => room.floor === floor).map(room => room.hall),
    connectors.map(stair => stair[floor]),
  );
  for (const [a, b] of segments.filter(([a,b]) => a[0] === b[0])) {
    for (const [c, d] of segments.filter(([c,d]) => c[1] === d[1])) {
      if (between(c[1], a[1], b[1]) && between(a[0], c[0], d[0])) points.push([a[0], c[1]]);
    }
  }
  for (const [a, b] of segments) {
    const vertical = a[0] === b[0];
    const axis = vertical ? 1 : 0;
    const stops = points.filter(p => p[1-axis] === a[1-axis] && between(p[axis], a[axis], b[axis]))
      .sort((p, q) => p[axis] - q[axis]);
    stops.forEach((point, index) => {
      const current = register(floor, point);
      if (index) connect(key(floor, stops[index - 1]), current, distance(stops[index - 1], point));
    });
  }
}
for (const stair of connectors) connect(key('eg', stair.eg), key('og', stair.og), 140, stair);

function shortest(start: Room, target: Room) {
  const from = key(start.floor, start.hall);
  const to = key(target.floor, target.hall);
  const scores = new Map([[from, 0]]);
  const previous = new Map<string, string>();
  const open = new Set([from]);
  while (open.size) {
    const current = [...open].reduce((best, id) => scores.get(id)! < scores.get(best)! ? id : best);
    open.delete(current);
    if (current === to) {
      const path = [current];
      while (path[0] !== from) path.unshift(previous.get(path[0])!);
      return path;
    }
    const entry = graph.get(current);
    if (!entry) continue;
    for (const edge of entry.edges) {
      if (edge.stairs && (start.floor === target.floor || entry.node.floor !== start.floor)) continue;
      const score = scores.get(current)! + edge.cost;
      if (score >= (scores.get(edge.to) ?? Infinity)) continue;
      scores.set(edge.to, score);
      previous.set(edge.to, current);
      open.add(edge.to);
    }
  }
}

function simplify(points: Point[]) {
  const clean: Point[] = [];
  for (const point of points) {
    const last = clean.at(-1);
    if (last && equal(last, point)) continue;
    const previous = clean.at(-2);
    if (previous && last && (
      (previous[0] === last[0] && last[0] === point[0] && between(last[1], previous[1], point[1])) ||
      (previous[1] === last[1] && last[1] === point[1] && between(last[0], previous[0], point[0]))
    )) clean.pop();
    clean.push(point);
  }
  return clean;
}

function hallDescription(floor: Floor, from: Point, to: Point) {
  if (from[0] === to[0]) {
    const corridor = from[0];
    if (corridor === corridors.gym && floor === 'eg') return 'Folgen Sie dem Gang vor den Turnsälen.';
    if (corridor === corridors.right) return 'Folgen Sie dem Gang im rechten Klassentrakt.';
    if (corridor === corridors.west) return 'Folgen Sie dem Gang im linken Trakt.';
    if (corridor === corridors.middle) return 'Folgen Sie dem Gang im Mitteltrakt.';
    if (corridor === corridors.aula && floor === 'eg') return 'Gehen Sie durch die Aula.';
  }
  if (from[1] === to[1] && from[1] === corridors.main) return 'Folgen Sie dem Verbindungsgang zwischen den Trakten.';
  if (from[1] === to[1] && from[1] === corridors.dining && floor === 'eg') return 'Folgen Sie dem Gang am Speisesaal.';
  return 'Gehen Sie bis zur nächsten Markierung.';
}

function directions(floor: Floor, segment: Point[], detail: string): GuideStep[] {
  const points = simplify(segment);
  return points.slice(1).map((next, index) => {
    const current = points[index];
    const previous = points[index - 1];
    const turn = previous ? (current[0] - previous[0]) * (next[1] - current[1]) -
      (current[1] - previous[1]) * (next[0] - current[0]) : 0;
    const kind = turn < 0 ? 'left' : turn > 0 ? 'right' : 'straight';
    const title = kind === 'left' ? 'Links abbiegen' : kind === 'right' ? 'Rechts abbiegen' : 'Dem Pfeil folgen';
    return { floor, kind, title, detail: index === points.length - 2 ? detail : hallDescription(floor, current, next), points: [current, next] };
  });
}

export function guide(start: Room, target: Room, targetLabel: string): GuideStep[] | undefined {
  const arrival: GuideStep = { floor: target.floor, kind: 'arrival', title: 'Ziel erreicht',
    detail: target.number ? targetLabel + ' · Raum ' + target.number : targetLabel,
    points: [], room: target };
  if (start.id === target.id) return [{ ...arrival, title: 'Sie sind bereits am Ziel' }];
  const ids = shortest(start, target);
  if (!ids) return;
  const instructions: GuideStep[] = [];
  let floor = start.floor;
  let points = [start.point];
  for (let index = 0; index < ids.length; index++) {
    const node = graph.get(ids[index])!.node;
    const next = ids[index + 1];
    const stairs = graph.get(ids[index])!.edges.find(edge => edge.to === next)?.stairs;
    points.push(node.point);
    if (!stairs) continue;
    instructions.push(...directions(floor, points, 'Gehen Sie bis zur Treppe.'));
    instructions.push({ floor, kind: 'stairs', title: 'Ins ' + floors[target.floor].name,
      detail: `Nehmen Sie die ${stairs.name} ${target.floor === 'og' ? 'nach oben' : 'nach unten'}. Tippen Sie erst am Treppenabsatz auf „Weiter“.`,
      points: [node.point, stairs.symbol] });
    floor = target.floor;
    points = [];
  }
  points.push(target.point);
  instructions.push(...directions(floor, points, target.box ? 'Gehen Sie zur markierten Tür: ' + targetLabel + '.' : 'Gehen Sie bis zum markierten Ziel: ' + targetLabel + '.'));
  return [...instructions, arrival];
}
