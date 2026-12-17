import { connectors, facilities, floors, locations, type Floor, type Point, type Room } from './school-plan.js';
import { classAt, type Assignments } from './school-rooms.js';
import type { GuideStep } from './school-routing.js';
import { h } from './views.js';

export const overviews = {
  eg: [76, 26, 985, 1024],
  og: [76, 26, 772, 1024],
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


// Map-only overlays traced from the numbered door plan; routing stays separate.
type AnnexRoom = readonly [id: string, box: readonly [number, number, number, number],
  name?: string, lines?: readonly string[]];
const sportRooms: readonly AnnexRoom[] = [
  ['60.03', [839,405,48,42], 'Sportlehrerinnen 1', ['Sport', 'Lehrerinnen 1']],
  ['wc-sport-nord', [887,405,27,34], 'WC'],
  ['60.04', [887,439,27,35], 'Garderobe Mädchen', ['Garderobe', 'Mädchen']],
  ['60.05', [887,474,11,45], 'WC'],
  ['waschraum-1', [898,474,16,22]],
  ['waschraum-2', [898,496,16,23]],
  ['60.06', [887,519,27,38], 'Garderobe Mädchen', ['Garderobe', 'Mädchen']],
  ['60.07', [887,557,27,26], 'Sportlehrerinnen 2', ['Sport', 'Lehrerinnen 2']],
  ['60.08', [887,583,27,55], 'Geräte'],
  ['60.09', [887,638,10,37], 'Lager'],
  ['sport-nebenraum-nord', [897,638,92,37]],
  ['sport-nebenraum-nord-aussen', [989,638,43,37]],
  ['60.10', [887,675,10,38], 'Lager'],
  ['sport-nebenraum-sued', [897,675,92,38]],
  ['sport-nebenraum-sued-aussen', [989,675,43,38]],
  ['60.11', [887,713,27,21], 'Sportlehrer 1', ['Sportlehrer 1']],
  ['60.12', [887,734,27,34], 'Garderobe Knaben', ['Garderobe', 'Knaben']],
  ['60.13', [887,768,11,39], 'WC'],
  ['waschraum-3', [898,768,16,19]],
  ['waschraum-4', [898,787,16,20]],
  ['60.14', [887,807,27,34], 'Garderobe Knaben', ['Garderobe', 'Knaben']],
  ['60.15', [887,841,27,24], 'Sportlehrer 2', ['Sportlehrer 2']],
  ['60.16', [887,865,27,56], 'Außengeräte'],
  ['60.17', [838,875,29,46], 'Ausweichraum', ['Ausweich-', 'raum']],
];
const artStorage: readonly AnnexRoom[] = [
  ['11.11', [166,744,38,63], 'Bildnerische Erziehung Sammlung', ['BE-Sammlung']],
];

function annexDrawing(floor: Floor) {
  const rooms = floor === 'eg' ? sportRooms : artStorage;
  return `<g aria-label="${floor === 'eg' ? 'Nebenräume am Turnsaal' : 'Nebenraum im Obergeschoss'}">
    ${rooms.map(([id, [x, y, w, height], name, display]) => {
      const roomNumber = /^\d{2}\.\d{2}$/.test(id) ? id : '';
      const lines = [...(display ?? (name ? [name] : [])), ...(roomNumber ? [roomNumber] : [])];
      const rotate = height > w * 1.15 && w <= 29;
      const labelWidth = rotate ? height : w;
      const labelHeight = rotate ? w : height;
      const numberOnly = name === 'Lager' && labelHeight < 13;
      const visible = numberOnly ? [roomNumber + ' Lager'] : lines;
      const size = Math.min(7.5, (labelWidth - 3) / Math.max(1, ...visible.map(line => line.length * .59)),
        (labelHeight - 2) / Math.max(1, visible.length * 1.12));
      const cx = x + w / 2, cy = y + height / 2;
      return `<g data-annex-room="${id}"${name ? ` aria-label="${h([roomNumber, name].filter(Boolean).join(' '))}"` : ''}>
        <title>${h([roomNumber, name].filter(Boolean).join(' ') || 'Nebenraum ohne bestätigten Namen')}</title>
        <rect x="${x+0.5}" y="${y+0.5}" width="${w-1}" height="${height-1}" rx="1.5"
          style="fill:${name ? '#edf1e9' : '#f2eee4'};stroke:#87907d;stroke-width:1${name ? '' : ';stroke-dasharray:2 2'}"/>
        ${visible.length ? `<text text-anchor="middle" dominant-baseline="central"
          transform="translate(${cx} ${cy})${rotate ? ' rotate(-90)' : ''}"
          style="fill:#304337;font-size:${size}px;font-weight:650">${visible.map((line, i) =>
            `<tspan x="0" y="${(i-(visible.length-1)/2)*size*1.12}">${h(line)}</tspan>`).join('')}</text>` : ''}
      </g>`;
    }).join('')}
  </g>`;
}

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
};

export function drawPlanPreview(floor: Floor) {
  return `<svg class="school-preview-svg" viewBox="${overviews[floor].join(' ')}" focusable="false">
    <path d="${floors[floor].outline}" class="plan-shell"/>
    ${locations.filter(room => room.floor === floor).map(room => room.box ? `<rect ${roomBox(room.box)}/>` : '').join('')}
  </svg>`;
}

export function routeView(floor: Floor, steps: GuideStep[], start?: Room, target?: Room, step?: GuideStep, initial = false) {
  if (!steps.length) return overviews[floor];
  if (step?.room) return bounds(roomPoints(step.room), 35, 155, 155);
  const points = (step && !initial ? step.points : steps.filter(item => item.floor === floor).flatMap(item =>
    item.kind === 'stairs' ? item.points.slice(0, 1) : item.points)).slice();
  if ((!step || initial) && start?.floor === floor) points.push(start.point);
  if ((!step || initial) && target?.floor === floor) points.push(...roomPoints(target));
  return points.length ? bounds(points, 51, 210, 230) : overviews[floor];
}

const linePoints = (points: Point[]) => points.map(point => point.join(',')).join(' ');
const landmarks: Record<Floor, [number, number, string][]> = {
  eg: [[303,527,'Aula'], [340,616,'Eingang'], [971,675,'Turnsäle']],
  og: [[328,532,'Bibliothek']],
};
const shortNames: Record<string, string> = {
  'Raum neben der Bibliothek': '', 'Turnsaal Mädchen': 'Turnsaal', 'Turnsaal Knaben': 'Turnsaal',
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
    ${locations.filter(room => room.floor === floor && room.box).map(room => {
      const box = room.box!;
      const [x,y,w,height] = box;
      const classes = classAt(room, assignments);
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
      const sign = room.number && !classes ? verifiedDoorLabels[room.number] : undefined;
      const signSize = sign ? Math.min(9, (w - 5) / (Math.max(...sign.map(line => line.length)) * .64),
        (height - 5) / (sign.length + 1)) : 0;
      const signLines = sign && [...sign, room.number!];
      return `<g class="plan-room ${kind}${selected}${context}"${sign ? ` data-door-sign="${h(room.number!)}"` : ''}>
        ${sign ? `<title>${h(room.number!)} · ${h(sign.join(' ').replace('Techn.', 'Technisches'))}</title>` : ''}
        <rect ${roomBox(box)}/>
        <line class="plan-door" x1="${door[0]}" y1="${door[1]}" x2="${door[2]}" y2="${door[3]}"/>
        ${signLines ? `<text class="plan-room-name" font-size="${signSize}">${signLines.map((line, i) =>
          `<tspan x="${centerX}" y="${centerY + (i - (signLines.length - 1) / 2) * signSize * 1.08}">${h(line)}</tspan>`).join('')}</text>` :
          `${label ? `<text class="plan-room-name" x="${centerX}" y="${centerY}" font-size="${size}">${h(label)}</text>` : ''}
          ${subline ? `<text class="plan-room-number" x="${centerX}" y="${centerY + 13}">${h(subline)}</text>` : ''}`}
      </g>`;
    }).join('')}
    ${annexDrawing(floor)}
    ${landmarks[floor].filter(([, ,name]) => !librarySelected || name !== 'Bibliothek').map(([x,y,name]) =>
      `<text class="plan-overview-label${name === 'Bibliothek' || name === 'Turnsäle' ? ' plan-overview-only' : ''}" x="${x}" y="${y}">${name}</text>`).join('')}
    ${floor === 'eg' ? '<text class="plan-landmark" transform="translate(443 713) rotate(-90)">Garderoben</text>' : ''}
    ${connectors.map(stair => {
      const [x,y] = stair.symbol;
      return `<g class="plan-facility" transform="translate(${x} ${y})"><rect x="-12" y="-10" width="24" height="20" rx="4"/><path d="M-7 5h4V2h4v-3h4v-4h3"/></g>`;
    }).join('')}
    ${facilities[floor].filter(([, [x, y]]) => floor !== 'eg' || x !== 910 || y !== 430).map(([label, [x,y]]) => `<g class="plan-facility"><rect x="${x-16}" y="${y-8}" width="32" height="16" rx="3"/><text x="${x}" y="${y+3}">${label}</text></g>`).join('')}`;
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
    xmlns="http://www.w3.org/2000/svg"><title id="school-svg-title">Schulkarte · ${floors[floor].name}</title>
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
      ${start?.floor === level && start.id !== target?.id ? `<circle class="plan-start" cx="${start.point[0]}" cy="${start.point[1]}" r="6"/>` : ''}
      ${target?.floor === level ? `<g class="plan-destination" transform="translate(${target.point.join(' ')})">
        <path d="M0 2C-2-2-7-5-7-10a7 7 0 0 1 14 0C7-5 2-2 0 2Z"/><circle cy="-10" r="2.4"/></g>` : ''}
    </g>`).join('')}
  </svg>`;
}
