export type Floor = 'eg' | 'og';
export type Point = readonly [number, number];
type Box = readonly [number, number, number, number];
type Segment = readonly [Point, Point];

export interface Room {
  id: string;
  number?: string;
  name: string;
  floor: Floor;
  box?: Box;
  point: Point;
  hall: Point;
  zone: string;
  classes: string;
  aliases?: string[];
  secondary?: boolean;
}

export const floors = {
  eg: { name: 'Erdgeschoss', short: 'EG', outline: 'M134 101L345 101L345 232L321 232L321 552L630 552L630 174L790 174L790 552L836 552L836 495L1084 495L1084 1115L836 1115L836 1018L630 1018L630 1200L472 1200L472 730L321 730L321 971L156 971L156 232L134 232Z M630 682L836 682L836 882L630 882Z' },
  og: { name: 'Obergeschoss', short: 'OG', outline: 'M134 101L345 101L345 232L321 232L321 552L630 552L630 174L790 174L790 682L630 682L630 1200L472 1200L472 730L321 730L321 971L156 971L156 232L134 232Z' },
};

const zone = {
  west: 'Linker Trakt', north: 'Rechter Klassentrakt', middle: 'Mitteltrakt',
  aula: 'Aula', library: 'Bibliotheksbereich', sport: 'Turnsaaltrakt', dining: 'Speisesaaltrakt',
};

const rooms: Room[] = [];
function numbered(floor: Floor, number: string, box: Box, point: Point, hall: Point,
  area: string, classes = '', name = '') {
  rooms.push({ floor, id: 'raum-' + number.replace('.', '-'), number, name, box, point, hall, zone: area, classes, secondary: !classes && !name });
}

type Row = [number, number, string, string?, string?];
function column(floor: Floor, area: string, x: number, width: number, corridor: number, rows: Row[]) {
  const doorX = corridor > x ? x + width : x;
  for (const [top, bottom, number, classes, name] of rows) {
    const y = Math.round((top + bottom) / 2);
    numbered(floor, number, [x, top, width, bottom - top], [doorX, y], [corridor, y], area, classes, name);
  }
}

// Geometry traced from the perspective-corrected door plans of both floors.
column('eg', zone.west, 134, 91, 240, [[101,210,'10.26','','Musiksaal'],[210,232,'10.25','','Musik Sammlung']]);
column('eg', zone.west, 255, 90, 240, [[101,232,'10.02','','Chemiesaal']]);
column('eg', zone.west, 156, 69, 240, [
  [232,342,'10.24','2H'],[342,446,'10.23','2G'],[446,552,'10.22','4A'],[552,656,'10.21','4G'],
  [681,710,'10.20','','Administration'],[710,762,'10.19','','Sekretariat'],[762,816,'10.18','','Direktion'],
]);
column('eg', zone.west, 255, 66, 240, [
  [232,287,'10.03','','Chemie Sammlung'],[287,314,'10.04','','Archiv'],[341,447,'10.05','2F'],[681,705,'10.11'],[705,727,'10.12'],
  [762,789,'10.14','','Sprechzimmer'],[789,816,'10.15','','Kopierzimmer'],
]);
numbered('eg','10.13',[255,727,66,35],[255,745],[240,745],zone.west,'','Schularzt');
numbered('eg','10.17',[156,816,165,155],[240,816],[240,816],zone.west,'','Konferenzzimmer');
rooms[rooms.length - 1].aliases = ['Konferenzraum'];
column('eg', zone.north, 630, 67, 710, [[174,286,'20.09','5D'],[286,366,'20.08','7A'],[366,446,'20.07','7B'],[446,552,'20.06','6D']]);
column('eg', zone.north, 724, 66, 710, [[174,286,'20.01','5B'],[286,393,'20.02','8E']]);
column('eg', zone.middle, 566, 64, 552, [[734,760,'50.03','','Coaching Room'],[760,860,'50.04','6A/C'],[860,912,'50.05','','Techn. Werken Sammlung']]);
column('eg', zone.middle, 472, 66, 552, [[1118,1200,'50.11','8A']]);
numbered('eg','50.25',[476,679,62,27],[538,692],[552,692],zone.middle,'','Technikraum');
numbered('eg','40.12',[630,591,143,91],[702,591],[702,571],zone.north,'8D');
numbered('eg','40.13',[773,591,63,91],[804,591],[804,571],zone.north,'8B');
numbered('eg','30.04',[690,882,60,107],[720,989],[720,1004],zone.dining,'6B','Speisesaal');
numbered('eg','30.05',[750,882,86,107],[792,989],[792,1004],zone.dining,'8C');

// Gym annexes keep the door-sign order along the gym corridor.
numbered('eg','60.03',[836,495,34,57],[852,552],[852,552],zone.sport,'','Sportlehrerinnen 1');
numbered('eg','60.04',[870,578,61,26],[870,590],[852,590],zone.sport,'','Garderobe Mädchen 1');
numbered('eg','60.06',[870,604,61,26],[870,617],[852,617],zone.sport,'','Garderobe Mädchen 2');
numbered('eg','60.07',[870,670,61,28],[870,684],[852,684],zone.sport,'','Sportlehrerinnen 2');
numbered('eg','60.11',[870,859,61,26],[870,872],[852,872],zone.sport,'','Sportlehrer 1');
numbered('eg','60.12',[870,885,61,41],[870,905],[852,905],zone.sport,'','Garderobe Knaben 1');
numbered('eg','60.15',[870,1046,23,69],[870,1052],[852,1052],zone.sport,'','Sportlehrer 2');
numbered('eg','60.17',[836,1058,34,57],[852,1058],[852,1058],zone.sport,'','Ausweichraum');

column('og', zone.west, 134, 91, 240, [[101,198,'11.20','','Biosaal'],[198,232,'11.30']]);
column('og', zone.west, 255, 90, 240, [[101,198,'11.02','','Physiksaal'],[198,232,'11.23']]);
column('og', zone.west, 156, 69, 240, [
  [232,282,'11.19','','Biologie Sammlung'],[282,414,'11.18','3E'],[414,442,'11.17','','Silent Room'],[442,552,'11.16','4D'],
  [552,652,'11.15','3G'],[652,758,'11.14','2E'],[758,838,'11.13','3B'],[838,971,'11.12','2D'],
]);
column('og', zone.west, 255, 66, 240, [
  [232,309,'11.03','','Physik Sammlung'],[337,416,'11.04','3D'],[416,498,'11.05','3C'],[758,838,'11.09','3A'],[838,971,'11.10','2C'],
]);
column('og', zone.north, 630, 67, 710, [[174,281,'21.09','4C'],[281,361,'21.08','4B'],[361,442,'21.07','4E'],[442,552,'21.06','4F']]);
column('og', zone.north, 724, 66, 710, [[174,282,'21.01','5C'],[282,390,'21.02','3F']]);
column('og', zone.middle, 472, 66, 552, [
  [674,783,'51.11','1A'],[783,886,'51.10','1B'],[886,990,'51.09','1C'],[990,1096,'51.08','1D'],[1096,1200,'51.07','1E'],
]);
column('og', zone.middle, 566, 64, 552, [[730,834,'51.03','2B'],[834,937,'51.04','2A'],[989,1095,'51.05','1G'],[1095,1200,'51.06','1F']]);
numbered('og','41.08',[630,591,92,91],[676,591],[676,571],zone.north,'7C/D');
numbered('og','41.09',[722,569,68,113],[722,580],[722,571],zone.north,'5E');
numbered('og','21.03',[724,444,66,50],[724,469],[710,469],zone.north,'','Serverraum');
numbered('og','11.11',[225,920,30,51],[240,920],[240,920],zone.west,'','Bildnerische Erziehung Sammlung');

const landmarks: Room[] = [
  { id: 'eingang', name: 'Eingang', floor: 'eg', point: [400,745], hall: [400,730], zone: zone.aula, classes: '', aliases: ['Haupteingang'] },
  { id: 'aula', name: 'Aula', floor: 'eg', point: [400,632], hall: [400,632], zone: zone.aula, classes: '' },
  { id: 'garderoben', name: 'Garderoben', floor: 'eg', point: [506,960], hall: [552,960], zone: zone.middle, classes: '', aliases: ['Garderobe'] },
  { id: 'schulwarte', name: 'Schulwarte', floor: 'eg', box: [566,1054,64,36], point: [566,1072], hall: [552,1072], zone: zone.middle, classes: '', aliases: ['Schulwart'] },
  { id: 'turnsaal-maedchen', name: 'Turnsaal Mädchen', floor: 'eg', box: [931,495,153,263], point: [931,650], hall: [852,650], zone: zone.sport, classes: '', aliases: ['Sporthalle Mädchen'] },
  { id: 'turnsaal-knaben', name: 'Turnsaal Knaben', floor: 'eg', box: [931,859,153,256], point: [931,998], hall: [852,998], zone: zone.sport, classes: '', aliases: ['Turnsaal Buben', 'Sporthalle Knaben'] },
  { id: 'wc-trakt-2-eg', name: 'WC im Erdgeschoss', floor: 'eg', box: [724,494,66,58],
    point: [724,523], hall: [710,523], zone: 'Trakt 2', classes: '', aliases: ['WC', 'Klo', 'Toilette', 'Toiletten'] },
  { id: 'bibliothek', name: 'Bibliothek', floor: 'og', box: [255,591,177,91], point: [376,591], hall: [376,571], zone: zone.library, classes: '', aliases: ['Bücherei'] },
];
const libraryClass: Room = { id: 'raum-bibliothek-nebenraum', name: 'Raum neben der Bibliothek', floor: 'og',
  box: [432,591,44,41], point: [454,591], hall: [454,571], zone: zone.library, classes: '5A' };

export const classroomRooms = [...rooms.filter(room => room.classes || room.secondary), libraryClass];
export const locations = [...landmarks, libraryClass, ...rooms];

// Corridor centre lines; staircases link the same landing on both floors.
export const corridors = { west: 240, main: 571, right: 710, middle: 552, dining: 1004, gym: 852, aula: 400 };
export const halls: Record<Floor, Segment[]> = {
  eg: [[[240,112],[240,816]],[[240,571],[852,571]],[[710,184],[710,571]],[[552,571],[552,1184]],
    [[552,1004],[852,1004]],[[852,552],[852,1058]],[[400,571],[400,730]],[[240,669],[400,669]]],
  og: [[[240,112],[240,920]],[[240,571],[722,571]],[[710,184],[710,571]],[[552,571],[552,1184]]],
};

export const connectors = [
  { id: 'aula-treppe', name: 'Haupttreppe bei der Aula', eg: [502,571] as Point, og: [502,571] as Point, symbol: [502,626] as Point },
  { id: 'linke-treppe', name: 'Treppe im linken Trakt', eg: [240,525] as Point, og: [240,525] as Point, symbol: [288,525] as Point },
  { id: 'rechte-treppe', name: 'Treppe im rechten Klassentrakt', eg: [710,418] as Point, og: [710,418] as Point, symbol: [757,418] as Point },
  { id: 'mittlere-treppe', name: 'Treppe bei den Garderoben', eg: [552,962] as Point, og: [552,962] as Point, symbol: [598,962] as Point },
] as const;
