import { read, transaction, write } from './db.js';
import { classroomRooms, floors, locations, type Room } from './school-plan.js';
import { searchTerms } from './search.js';

export type Assignments = Record<string, string>;
interface RoomPlan {
  revision: number;
  year: string;
  assignments: Assignments;
}
const settingsKey = 'school-map-assignments';
const defaults = Object.fromEntries(classroomRooms.map(room => [room.id, room.classes]));

export function roomPlan(): RoomPlan {
  const saved = read<{ value: string }>('SELECT value FROM settings WHERE key = ?', settingsKey);
  return saved ? JSON.parse(saved.value) as RoomPlan : { revision: 0, year: '', assignments: defaults };
}

export function publishRoomPlan(plan: RoomPlan) {
  return transaction(() => {
    if (roomPlan().revision !== plan.revision) return false;
    write('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      settingsKey, JSON.stringify({ ...plan, revision: plan.revision + 1 }));
    return true;
  });
}

export function expandClasses(value: string) {
  return value.split('/').map((part, index) => index > 0 && /^[A-Z]$/.test(part) ? value[0] + part : part).filter(Boolean);
}
export function normalizeClasses(value: string) {
  const trimmed = value.toUpperCase().replace(/\s/g, '').replace(/[,;]/g, '/');
  if (!trimmed) return '';
  const classes = expandClasses(trimmed);
  if (!classes.length || trimmed.startsWith('/') || trimmed.endsWith('/') || trimmed.includes('//') ||
    classes.some(label => !/^[1-8][A-Z]$/.test(label))) return undefined;
  return [...new Set(classes)].map((label, index) => index && label[0] === classes[0][0] ? label[1] : label).join('/');
}

export function classAt(room: Room, assignments: Assignments) {
  return assignments[room.id] ?? room.classes;
}

export function roomLabel(room: Room, assignments: Assignments) {
  return classAt(room, assignments) || room.name || 'Raum ' + room.number;
}

export function roomDescription(room: Room) {
  return [room.number ? 'Raum ' + room.number : '', room.number ? 'Trakt ' + room.number[0] : '', floors[room.floor].name].filter(Boolean).join(' · ');
}

export function roomAliases(room: Room, assignments: Assignments) {
  const classes = classAt(room, assignments);
  return [room.id, room.number ?? '', room.name, classes, ...expandClasses(classes), ...(room.aliases ?? [])];
}

export function findRoom(query: string, assignments: Assignments) {
  const terms = searchTerms(query).filter(Boolean);
  return locations.find(room => room.id === query) ?? locations.find(room =>
    roomAliases(room, assignments).concat(roomLabel(room, assignments)).flatMap(searchTerms).some(term => terms.includes(term)));
}
