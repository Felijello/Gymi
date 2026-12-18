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
  eg: { name: 'Erdgeschoss', short: 'EG', outline: 'M105 55H265V177H247V452H597V120H731V452H838V403H1032V921H838V810H544V1021H421V581H247V807H123V177H105Z M544 579H838V738H544Z' },
  og: { name: 'Obergeschoss', short: 'OG', outline: 'M105 55H265V177H247V452H597V120H731V452H819V552H544V1021H421V581H247V807H123V177H105Z' },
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

column('eg', zone.west, 105, 61, 185, [[55,145,'10.26','','Musiksaal'],[145,177,'10.25','','Musik Sammlung']]);
column('eg', zone.west, 123, 43, 185, [
  [177,250,'10.24','2H'],[250,328,'10.23','2G'],[328,452,'10.22','4A'],[452,543,'10.21','4G'],
  [559,594,'10.20','','Administration'],[594,642,'10.19','','Sekretariat'],[642,700,'10.18','','Direktion'],
]);
column('eg', zone.west, 204, 61, 185, [[55,177,'10.02','','Chemiesaal']]);
column('eg', zone.west, 204, 43, 185, [
  [177,213,'10.03','','Chemie Sammlung'],[213,243,'10.04','','Archiv'],[258,333,'10.05','2F'],[559,585,'10.11'],[585,611,'10.12'],
  [617,652,'10.13','','Schularzt'],[652,678,'10.14','','Sprechzimmer'],[678,704,'10.15','','Kopierzimmer'],
]);
numbered('eg','10.17',[123,700,124,107],[185,748],[185,748],zone.west,'','Konferenzzimmer für Außenstehende');
rooms[rooms.length - 1].aliases = ['Konferenzraum', 'Konferenzzimmer'];
column('eg', zone.north, 597, 45, 660, [
  [120,208,'20.09','5D'],[208,275,'20.08','7A'],[275,352,'20.07','7B'],[352,452,'20.06','6D'],
]);
column('eg', zone.north, 678, 53, 660, [[120,208,'20.01','5B'],[208,306,'20.02','8E']]);
column('eg', zone.middle, 502, 42, 482, [[620,653,'50.03','','Coaching Room'],[653,723,'50.04','6A/C'],[723,759,'50.05','','Techn. Werken Sammlung']]);
column('eg', zone.middle, 421, 43, 482, [[962,1021,'50.11','8A']]);
numbered('eg','50.25',[421,551,43,38],[464,570],[482,570],zone.middle,'','Technikraum');
numbered('eg','40.12',[551,506,105,73],[602,506],[602,476],zone.north,'8D');
numbered('eg','40.13',[656,506,180,73],[746,506],[746,476],zone.north,'8B');
numbered('eg','30.04',[544,738,142,54],[603,792],[603,801],zone.dining,'6B','Speisesaal');
numbered('eg','30.05',[686,738,152,54],[747,792],[747,801],zone.dining,'8C');

// Corridor-side thresholds, matched to the confirmed door signs and Trakt 6 plan.
numbered('eg','60.03',[839,405,48,42],[876,447],[876,449],zone.sport,'','Sportlehrerinnen 1');
numbered('eg','60.04',[887,439,27,35],[887,458],[876,458],zone.sport,'','Garderobe Mädchen 1');
numbered('eg','60.06',[887,519,27,38],[887,540],[876,540],zone.sport,'','Garderobe Mädchen 2');
numbered('eg','60.07',[887,557,27,26],[887,570],[876,570],zone.sport,'','Sportlehrerinnen 2');
numbered('eg','60.11',[887,713,27,21],[887,724],[876,724],zone.sport,'','Sportlehrer 1');
numbered('eg','60.12',[887,734,27,34],[887,751],[876,751],zone.sport,'','Garderobe Knaben 1');
numbered('eg','60.15',[887,841,27,24],[887,853],[876,853],zone.sport,'','Sportlehrer 2');
numbered('eg','60.17',[838,875,29,46],[867,898],[876,898],zone.sport,'','Ausweichraum');

column('og', zone.west, 105, 61, 185, [[55,143,'11.20','','Biosaal'],[143,177,'11.30']]);
column('og', zone.west, 123, 43, 185, [
  [177,224,'11.19','','Biologie Sammlung'],[224,313,'11.18','3E'],[313,340,'11.17','','Silent Room'],[340,452,'11.16','4D'],
  [452,529,'11.15','3G'],[529,606,'11.14','2E'],[606,680,'11.13','3B'],[680,807,'11.12','2D'],
]);
column('og', zone.west, 204, 61, 185, [[55,143,'11.02','','Physiksaal'],[143,177,'11.23']]);
column('og', zone.west, 204, 43, 185, [
  [177,247,'11.03','','Physik Sammlung'],[267,336,'11.04','3D'],[336,403,'11.05','3C'],[609,680,'11.09','3A'],[680,807,'11.10','2C'],
]);
column('og', zone.north, 597, 45, 660, [
  [120,220,'21.09','4C'],[220,283,'21.08','4B'],[283,353,'21.07','4E'],[353,452,'21.06','4F'],
]);
column('og', zone.north, 678, 53, 660, [[120,220,'21.01','5C'],[220,306,'21.02','3F']]);
column('og', zone.middle, 421, 43, 482, [
  [571,653,'51.11','1A'],[653,731,'51.10','1B'],[731,806,'51.09','1C'],[806,910,'51.08','1D'],[910,1021,'51.07','1E'],
]);
column('og', zone.middle, 502, 42, 482, [[623,702,'51.03','2B'],[702,773,'51.04','2A'],[829,919,'51.05','1G'],[919,1021,'51.06','1F']]);
numbered('og','41.08',[553,506,113,46],[606,506],[606,476],zone.north,'7C/D');
numbered('og','41.09',[731,452,88,100],[731,476],[731,476],zone.north,'5E');

numbered('og','21.03',[678,353,53,43],[678,376],[660,376],zone.north,'','Serverraum');
numbered('og','11.11',[166,744,38,63],[185,744],[185,742],zone.west,'','Bildnerische Erziehung Sammlung');

const landmarks: Room[] = [
  { id: 'eingang', name: 'Eingang', floor: 'eg', point: [340,580], hall: [340,580], zone: zone.aula, classes: '', aliases: ['Haupteingang'] },
  { id: 'aula', name: 'Aula', floor: 'eg', point: [340,523], hall: [340,523], zone: zone.aula, classes: '' },
  { id: 'garderoben', name: 'Garderoben', floor: 'eg', point: [449,701], hall: [482,701], zone: zone.middle, classes: '', aliases: ['Garderobe'] },
  { id: 'schulwarte', name: 'Schulwarte', floor: 'eg', box: [502,854,42,61], point: [502,884], hall: [482,884], zone: zone.middle, classes: '', aliases: ['Schulwart'] },
  { id: 'turnsaal-maedchen', name: 'Turnsaal Mädchen', floor: 'eg', box: [914,403,118,235], point: [914,496], hall: [876,496], zone: zone.sport, classes: '', aliases: ['Sporthalle Mädchen'] },
  { id: 'turnsaal-knaben', name: 'Turnsaal Knaben', floor: 'eg', box: [914,713,118,208], point: [914,787], hall: [876,787], zone: zone.sport, classes: '', aliases: ['Turnsaal Buben', 'Sporthalle Knaben'] },
  { id: 'wc-trakt-2-eg', name: 'WC im Erdgeschoss', floor: 'eg', box: [678,403,53,44],
    point: [678,421], hall: [660,421], zone: 'Trakt 2', classes: '', aliases: ['WC', 'Klo', 'Toilette', 'Toiletten'] },
  { id: 'bibliothek', name: 'Bibliothek', floor: 'og', box: [247,506,158,53], point: [288,506], hall: [288,476], zone: zone.library, classes: '', aliases: ['Bücherei'] },
];
const libraryClass: Room = { id: 'raum-bibliothek-nebenraum', name: 'Raum neben der Bibliothek', floor: 'og',
  box: [405,506,44,53], point: [427,506], hall: [427,476], zone: zone.library, classes: '5A' };

export const classroomRooms = [...rooms.filter(room => room.classes || room.secondary), libraryClass];
export const locations = [...landmarks, libraryClass, ...rooms];

// Corridor centre lines and staircase landings share the same coordinates on each floor.
export const halls: Record<Floor, Segment[]> = {
  eg: [[[185,476],[876,476]],[[185,55],[185,748]],[[340,476],[340,580]],[[660,120],[660,476]],
    [[482,476],[482,1021]],[[482,801],[876,801]],[[876,449],[876,921]],[[185,551],[340,551]]],
  og: [[[185,476],[731,476]],[[185,55],[185,744]],[[660,120],[660,476]],[[482,476],[482,1021]]],
};

export const connectors = [
  { id: 'aula-treppe', name: 'Haupttreppe bei der Aula', eg: [420,476] as Point, og: [420,476] as Point, symbol: [458,526] as Point },
  { id: 'linke-treppe', name: 'Treppe im linken Trakt', eg: [185,425] as Point, og: [185,425] as Point, symbol: [224,427] as Point },
  { id: 'rechte-treppe', name: 'Treppe im rechten Klassentrakt', eg: [660,329] as Point, og: [660,329] as Point, symbol: [705,329] as Point },
  { id: 'mittlere-treppe', name: 'Treppe bei den Garderoben', eg: [482,801] as Point, og: [482,801] as Point, symbol: [524,801] as Point },
] as const;

export const facilities: Record<Floor, [string, Point][]> = {
  eg: [['Aufzug', [520,517]]],
  og: [['Aufzug', [520,517]]],
};
