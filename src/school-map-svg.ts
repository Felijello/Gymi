import { floors, locations, type Floor, type Point, type Room } from './school-plan.js';
import { classAt, type Assignments } from './school-rooms.js';
import type { GuideStep } from './school-routing.js';
import { h } from './views.js';

export const overviews = {
  eg: [104, 71, 1010, 1159],
  og: [104, 71, 716, 1159],
} satisfies Record<Floor, number[]>;
const bounds = (points: Point[], padding: number, minWidth: number, minHeight: number) => {
  const x = points.map(p => p[0]);
  const y = points.map(p => p[1]);
  const left = Math.min(...x), right = Math.max(...x), top = Math.min(...y), bottom = Math.max(...y);
  const width = Math.max(minWidth, right - left + padding * 2);
  const height = Math.max(minHeight, bottom - top + padding * 2);
  return [(left + right - width) / 2, (top + bottom - height) / 2, width, height];
};
const roomPoints = (room: Room): Point[] => room.box ?
  [room.point, [room.box[0], room.box[1]], [room.box[0] + room.box[2], room.box[1] + room.box[3]]] : [room.point];

const roomBox = ([x, y, width, height]: NonNullable<Room['box']>) =>
  `x="${x + 1}" y="${y + 1}" width="${width - 2}" height="${height - 2}" rx="3"`;


// Verified annexes appear on the map only, not in routing or search.
type MapRoom = Room & { mapOnly?: true; labelLines?: readonly string[] };
type MapRoomSpec = readonly [Floor, string, string, NonNullable<Room['box']>, (readonly string[])?];
const annexSpecs: readonly MapRoomSpec[] = [
  ['eg', '60.08', 'Geräte', [888,758,43,50]],
  ['eg', '60.09', 'Lager', [931,758,153,50]],
  ['eg', '60.10', 'Lager', [931,808,153,51]],
  ['eg', '60.14', 'Garderobe Knaben', [870,1018,61,28], ['Garderobe', 'Knaben']],
  ['eg', '60.16', 'Außengeräte', [893,1046,38,69], ['Außen-', 'geräte']],
  ['og', '41.10', 'Textiles Werken Sammlung', [724,552,66,17], ['Textiles Werken', 'Sammlung']],
  ['eg', 'T-AULA-EG', 'Treppe', [476,594,53,64], ['Treppe']],
  ['og', 'T-AULA-OG', 'Treppe', [476,594,53,64], ['Treppe']],
  ['eg', 'T-LINKS-EG', 'Treppe', [255,498,66,54], ['Treppe']],
  ['og', 'T-LINKS-OG', 'Treppe', [255,498,66,54], ['Treppe']],
  ['eg', 'T-RECHTS-EG', 'Treppe', [724,390,66,54], ['Treppe']],
  ['og', 'T-RECHTS-OG', 'Treppe', [724,390,66,54], ['Treppe']],
  ['eg', 'T-MITTE-EG', 'Treppe', [566,937,64,52], ['Treppe']],
  ['og', 'T-MITTE-OG', 'Treppe', [566,937,64,52], ['Treppe']],
  ['eg', 'LIFT-EG', 'Aufzug', [566,592,24,26], ['Aufzug']],
  ['og', 'LIFT-OG', 'Aufzug', [566,592,24,26], ['Aufzug']],
  ['eg', 'WINDFANG', 'Windfang', [321,682,155,48], ['Windfang']],
  ['eg', 'WC-BARRIEREFREI-EG', 'WC', [566,718,27,16], ['WC']],
  ['eg', 'WC-SPEISESAAL', 'WC', [630,954,27,35], ['WC']],
  ['eg', 'WC-TURNSAAL-OBEN', 'WC', [870,495,61,40], ['WC']],
  ['eg', 'WC-TURNSAAL-UNTEN', 'WC', [870,926,61,52], ['WC']],
  ['og', 'WC-RECHTS-OG', 'WC', [724,494,66,58], ['WC']],
  ['og', 'WC-HERREN-OG', 'WC', [566,650,64,28], ['WC']],
  ['og', 'WC-DAMEN-OG', 'WC', [592,678,38,52], ['WC']],
  ['og', 'WC-BARRIEREFREI-OG', 'WC', [566,714,26,16], ['WC']],
  // Rooms drawn without a label on the door plan.
  ['eg', 'INSEL-1', '', [255,590,20,21], []],
  ['eg', 'INSEL-2', '', [275,590,19,21], []],
  ['eg', 'INSEL-3', '', [294,590,27,21], []],
  ['eg', 'INSEL-4', '', [255,611,39,29], []],
  ['eg', 'INSEL-5', '', [294,611,27,29], []],
  ['eg', 'INSEL-6', '', [255,640,46,18], []],
  ['eg', 'INSEL-7', '', [301,640,20,18], []],
  ['eg', 'LIFT-NEBEN-EG', '', [590,592,40,26], []],
  ['eg', 'LIFT-VORRAUM-EG', '', [566,618,64,19], []],
  ['og', 'LIFT-NEBEN-OG', '', [590,592,40,42], []],
  ['og', 'LIFT-KAMMER-OG', '', [590,610,13,23], []],
  ['og', 'UNTER-AUFZUG-OG', '', [566,618,24,15], []],
  ['og', 'VOR-WC-OG', '', [566,633,64,17], []],
  ['og', 'NEBEN-WC-DAMEN-OG', '', [566,678,26,36], []],
  ['eg', 'NEBEN-WC-1', '', [566,655,36,16], []],
  ['eg', 'NEBEN-WC-2', '', [602,655,28,16], []],
  ['eg', 'NEBEN-WC-3', '', [566,671,31,13], []],
  ['eg', 'NEBEN-WC-4', '', [597,671,33,13], []],
  ['eg', 'UNTER-AUFZUG-EG', '', [566,637,64,18], []],
  ['eg', 'UEBER-COACHING-1', '', [566,684,64,34], []],
  ['eg', 'UEBER-COACHING-2', '', [593,718,37,16], []],
  ['eg', 'TURNSAAL-NEBEN-1', '', [870,535,61,43], []],
  ['eg', 'TURNSAAL-NEBEN-2', '', [870,698,61,60], []],
  ['eg', 'TURNSAAL-NEBEN-3', '', [870,758,18,50], []],
  ['eg', 'TURNSAAL-NEBEN-4', '', [870,808,18,51], []],
  ['eg', 'TURNSAAL-NEBEN-5', '', [888,808,43,51], []],
  ['eg', 'TURNSAAL-NEBEN-6', '', [870,630,61,40], []],
  ['eg', 'TURNSAAL-NEBEN-7', '', [870,978,61,40], []],
  ['eg', 'SCHULWART-1', '', [566,1018,64,36], []],
  ['eg', 'SCHULWART-2', '', [566,1090,64,27], []],
  ['eg', 'SCHULWART-3', '', [566,1117,64,83], []],
  ['og', 'NEBEN-OG-1', '', [255,587,66,20], []],
  ['og', 'NEBEN-OG-2', '', [255,680,66,42], []],
  ['og', 'NEBEN-OG-3', '', [255,722,66,36], []],
  ['eg', 'NEBEN-SPEISESAAL-1', '', [630,882,60,55], []],
  ['eg', 'NEBEN-SPEISESAAL-2', '', [657,937,33,52], []],
  ['eg', 'NEBEN-SPEISESAAL-3', '', [630,937,27,17], []],
  ['eg', 'NEBEN-TREPPE-MITTE', '', [566,912,64,25], []],
  ['eg', 'NISCHE-WEST-EG', '', [255,314,66,27], []],
  ['og', 'NISCHE-WEST-OG', '', [255,309,66,28], []],
  ['og', 'GALERIE-OG', '', [321,682,151,48], []],
];
const mapRooms: readonly MapRoom[] = [...locations, ...annexSpecs.map(
  ([floor, number, name, box, labelLines]): MapRoom => {
    const point: Point = [box[0], box[1] + box[3] / 2];
    return { floor, number, name, box, point, hall: point, id: 'map-' + number,
      classes: '', zone: '', mapOnly: true, labelLines: labelLines ?? [name] };
  })];

// Names confirmed by the photographed door signs, joined only to existing room numbers.
const verifiedDoorLabels: Partial<Record<string, readonly string[]>> = {
  '10.03': ['Chemie', 'Sammlung'],
  '10.04': ['Archiv'],
  '10.25': ['Musik', 'Sammlung'],
  '11.03': ['Physik', 'Sammlung'],
  '11.17': ['Silent Room'],
  '11.19': ['Biologie', 'Sammlung'],
  '50.03': ['Coaching', 'Room'],
  '50.05': ['Techn. Werken', 'Sammlung'],
  '60.03': ['Sport', 'Lehrerinnen 1'],
  '60.04': ['Garderobe', 'Mädchen 1'],
  '60.06': ['Garderobe', 'Mädchen 2'],
  '60.07': ['Sport', 'Lehrerinnen', '2'],
  '60.11': ['Sport', 'Lehrer 1'],
  '60.12': ['Garderobe', 'Knaben 1'],
  '60.15': ['Sport', 'Lehrer 2'],
  '60.17': ['Ausweich-', 'raum'],
  '21.03': ['Serverraum'],
  '11.11': ['BE-', 'Sammlung'],
};

export function drawPlanPreview(floor: Floor) {
  return `<svg class="school-preview-svg" viewBox="${overviews[floor].join(' ')}" focusable="false">
    <path d="${floors[floor].outline}" class="plan-shell"/>
    ${mapRooms.filter(room => room.floor === floor).map(room => room.box ? `<rect ${roomBox(room.box)}/>` : '').join('')}
  </svg>`;
}

export function routeView(floor: Floor, steps: GuideStep[], start?: Room, target?: Room, step?: GuideStep, initial = false) {
  if (!steps.length) return start?.floor === floor ? bounds([start.point], 192, 576, 576) : overviews[floor];
  if (step?.room) return bounds(roomPoints(step.room), 35, 155, 155);
  const points = (step && !initial ? step.points : steps.filter(item => item.floor === floor).flatMap(item =>
    item.kind === 'stairs' ? item.points.slice(0, 1) : item.points)).slice();
  if ((!step || initial) && start?.floor === floor) points.push(start.point);
  if ((!step || initial) && target?.floor === floor) points.push(...roomPoints(target));
  return points.length ? bounds(points, 51, 210, 230) : overviews[floor];
}

const linePoints = (points: Point[]) => points.map(point => point.join(',')).join(' ');
const landmarks: Record<Floor, [number, number, string][]> = {
  eg: [[398,625,'Aula'], [400,788,'Eingang'], [1008,808,'Turnsäle']],
  og: [[376,640,'Bibliothek']],
};
const shortNames: Record<string, string> = {
  'WC im Erdgeschoss': 'WC', 'Raum neben der Bibliothek': '', 'Turnsaal Mädchen': 'Turnsaal', 'Turnsaal Knaben': 'Turnsaal',
};

function closeToRoute(room: Room, steps: GuideStep[]) {
  const [x, y] = room.hall;
  return steps.some(({ points: [a, b] }) => a && b &&
    x >= Math.min(a[0], b[0]) - 30 && x <= Math.max(a[0], b[0]) + 30 &&
    y >= Math.min(a[1], b[1]) - 30 && y <= Math.max(a[1], b[1]) + 30);
}

function floorDrawing(floor: Floor, assignments: Assignments, steps: GuideStep[], start?: Room, target?: Room) {
  const librarySelected = start?.id === 'bibliothek' || target?.id === 'bibliothek';
  return `<path class="plan-shell" d="${floors[floor].outline}"/>
    ${mapRooms.filter(room => room.floor === floor && room.box).map(room => {
      const box = room.box!;
      const [x,y,w,height] = box;
      const classes = room.mapOnly ? '' : classAt(room, assignments);
      const short = shortNames[room.name] ?? room.name;
      const label = classes || short || room.number || '';
      const number = room.number && (classes || short) ? room.number : '';
      const subline = number || (room.id.startsWith('turnsaal-') ? room.name.split(' ')[1] : '');
      const [px,py] = room.point;
      const verticalDoor = px === x || px === x + w;
      const door = verticalDoor ? [px,py-5,px,py+5] : [px-5,py,px+5,py];
      const kind = classes ? 'plan-classroom' : short ? 'plan-special' : 'plan-secondary';
      const selected = room.id === target?.id ? ' plan-target' : room.id === start?.id ? ' plan-start-room' : '';
      const context = closeToRoute(room, steps) ? ' plan-room-near' : '';
      const centerX = x + w / 2;
      const centerY = y + height / 2;
      const size = Math.min(classes ? 17 : 15, (w - 8) / Math.max(1, label.length * .54));
      const sign = room.mapOnly ? room.labelLines : room.number && !classes ? verifiedDoorLabels[room.number] : undefined;
      const signSize = sign ? Math.min(9, (w - 5) / (Math.max(room.number!.length, ...sign.map(line => line.length)) * .64),
        (height - 5) / (sign.length + 1)) : 0;
      const signLines = sign && (/^\d/.test(room.number!) ? [...sign, room.number!] : sign);
      return `<g class="plan-room ${kind}${selected}${context}"${sign ? ` data-${room.mapOnly ? 'map-only-room' : 'door-sign'}="${h(room.number!)}"` : ''}>
        ${sign ? `<title>${h(room.number!)} · ${h(room.mapOnly ? room.name : sign.join(' ').replace('Techn.', 'Technisches'))}</title>` : ''}
        <rect ${roomBox(box)}/>
        ${room.mapOnly ? '' : `<line class="plan-door" x1="${door[0]}" y1="${door[1]}" x2="${door[2]}" y2="${door[3]}"/>`}
        ${signLines ? `<text class="plan-room-name" font-size="${signSize}">${signLines.map((line, i) =>
          `<tspan x="${centerX}" y="${centerY + (i - (signLines.length - 1) / 2) * signSize * 1.08}">${h(line)}</tspan>`).join('')}</text>` :
          `${label ? `<text class="plan-room-name" x="${centerX}" y="${centerY}" font-size="${size}">${h(label)}</text>` : ''}
          ${subline ? `<text class="plan-room-number" x="${centerX}" y="${centerY + 13}">${h(subline)}</text>` : ''}`}
      </g>`;
    }).join('')}
    ${landmarks[floor].filter(([, ,name]) => !librarySelected || name !== 'Bibliothek').map(([x,y,name]) =>
      `<text class="plan-overview-label${name === 'Bibliothek' || name === 'Turnsäle' ? ' plan-overview-only' : ''}" x="${x}" y="${y}"${name === 'Eingang' ? ` transform="translate(${x} ${y}) scale(1.5) translate(${-x} ${-y})"` : ''}>${name}</text>`).join('')}
    ${floor === 'eg' ? '<line class="plan-divider" x1="538" y1="710" x2="538" y2="1114"/><text class="plan-landmark" transform="translate(506 944) rotate(-90)">Garderoben</text>' : ''}`;
}

function chevrons([a,b]: Point[]) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const count = Math.max(0, Math.floor(Math.hypot(dx, dy) / 29));
  const rotation = Math.atan2(dy, dx) * 180 / Math.PI;
  return Array.from({ length: count }, (_, index) => {
    const t = (index + 1) / (count + 1);
    return `<path class="plan-chevron" d="M-2.5 -2.6L.7 0l-3.2 2.6" transform="translate(${a[0]+dx*t} ${a[1]+dy*t}) rotate(${rotation})"/>`;
  }).join('');
}


export function drawMap(floor: Floor, steps: GuideStep[], stepNumber: number, assignments: Assignments,
  start?: Room, target?: Room) {
  const active = steps[stepNumber];
  const initialView = routeView(floor, steps, start, target, active?.floor === floor ? active : undefined, stepNumber === 0);
  return `<svg class="school-svg" data-detail="${!steps.length ? 'overview' : active?.room ? 'close' : 'route'}" role="img" aria-labelledby="school-svg-title" viewBox="${initialView.join(' ')}"
    xmlns="http://www.w3.org/2000/svg"><title id="school-svg-title">Raumplan · ${floors[floor].name}</title>
    <defs><marker id="route-tip" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L10 5 0 10z"/></marker></defs>
    ${(['eg','og'] as const).map(level => `<g data-plan-floor="${level}"${level !== floor ? ' class="plan-hide"' : ''}>
      <g class="plan-drawing${steps.some(item => item.floor === level && item.points.length) ? ' plan-routed' : ''}">${floorDrawing(level, assignments, steps.filter(item => item.floor === level), start, target)}</g>
      ${(() => {
        const points = steps.filter(item => item.floor === level && item.kind !== 'stairs').flatMap(item => item.points);
        if (points.length < 2) return '';
        const line = linePoints(points);
        return `<g class="plan-path"><polyline class="plan-route-outline" points="${line}"/><polyline class="plan-route-base" points="${line}"/></g>`;
      })()}
      ${steps.map((item, index) => {
        if (item.floor !== level || item.points.length < 2) return '';
        const css = item.kind === 'stairs' ? ' plan-stair-path' : '';
        const points = linePoints(item.points);
        return `<g class="plan-path${css}${index === stepNumber ? ' plan-current' : ''}" data-plan-step="${index}">
          ${item.kind === 'stairs' ? `<polyline class="plan-route-base" points="${points}"/>` : ''}
          <polyline class="plan-route-active" points="${points}" pathLength="1" marker-end="url(#route-tip)"/>
          ${item.kind !== 'stairs' ? chevrons(item.points) : ''}
        </g>`;
      }).join('')}
      ${start?.floor === level && start.id !== target?.id ? `<g class="plan-here" transform="translate(${start.point.join(' ')})">
        <circle class="plan-start-halo" r="22"/><circle class="plan-start" r="12"/></g>` : ''}
      ${target?.floor === level ? `<g class="plan-destination" transform="translate(${target.point.join(' ')})">
        <path d="M0 2C-2-2-7-5-7-10a7 7 0 0 1 14 0C7-5 2-2 0 2Z"/><circle cy="-10" r="2.4"/></g>` : ''}
    </g>`).join('')}
  </svg>`;
}
