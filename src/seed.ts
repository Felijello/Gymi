import sharp from 'sharp';
import { config } from './config.js';
import { publish, read, replaceDraft, routeById, transaction, write, type Step } from './db.js';
import { savePhoto } from './images.js';

if (!config.demo) throw new Error('Demodaten können nur in einer Demo-Datenbank angelegt werden.');
if (read('SELECT 1 FROM settings WHERE key = ?', 'demo_seed')) {
  console.log('Demodaten wurden bereits angelegt.');
} else {
  const sources = [
    ['demo-eingang', 'Demo-Eingang', 'Erdgeschoß'],
    ['demo-forum', 'Demo-Forum', 'Erdgeschoß'],
    ['demo-stiege', 'Demo-Stiege', 'Erdgeschoß'],
    ['demo-galerie', 'Demo-Galerie', '1. Stock'],
    ['demo-lernecke', 'Demo-Lernecke', '1. Stock'],
  ];
  const targets = [
    ['demo-leseraum', 'Demo-Leseraum', 'B 12', '1. Stock', 'Bücherei Bibliothek Bücher', 'Grünes Türschild „B 12“', null],
    ['demo-musikzimmer', 'Demo-Musikzimmer', 'M 04', 'Erdgeschoß', 'Musik Instrumente', 'Türschild „M 04“ mit Note', null],
    ['demo-atelier', 'Demo-Atelier', 'A 02', 'Erdgeschoß', 'Zeichnen Kunst Malen', 'Türschild „A 02“', null],
    ['demo-servicestelle', 'Demo-Servicestelle', 'S 01', 'Erdgeschoß', 'Sekretariat Auskunft', 'Schild „S 01“', null],
    ['demo-labor', 'Demo-Labor', 'L 13', '1. Stock', 'Chemie Versuch', 'Türschild „L 13“', null],
    ['demo-projektraum', 'Demo-Projektraum', 'P 11', '1. Stock', 'Gruppe Technik', 'Türschild „P 11“', null],
    ['demo-klangraum', 'Demo-Klangraum', 'K 10', '1. Stock', 'Probe Musik', 'Türschild „K 10“', null],
    ...sources.map(([id, name, floor]) => [id, name, '', floor, '', `QR-Schild „${name}“`, id]),
  ];
  const scenes = [
    ['Wegweiser Stiege', 'STIEGE', '→', 'Wegweiser mit Pfeil nach rechts und der Aufschrift Stiege.',
      'Geh geradeaus bis zum Schild „Stiege“. Bieg dort rechts ab.'],
    ['Stiege zum 1. Stock', '1. STOCK', '↑', 'Wegweiser mit einem Pfeil nach oben zum ersten Stock.',
      'Geh die Stiege hinauf in den 1. Stock.'],
    ['Wegweiser Räume B', 'RÄUME B', '←', 'Wegweiser mit Pfeil nach links zu den Räumen B.',
      'Bieg beim Schild „Räume B“ links ab.'],
    ['Türschild B 12', 'B 12', '', 'Grünes Türschild mit der Aufschrift B 12.',
      'Geh zur Tür mit dem grünen Schild „B 12“.'],
    ['Wegweiser Räume M', 'RÄUME M', '→', 'Wegweiser mit Pfeil nach rechts zu den Räumen M.',
      'Bieg beim Schild „Räume M“ rechts ab.'],
    ['Wegweiser M 04', 'M 04', '↑', 'Wegweiser mit Pfeil geradeaus zu M 04.',
      'Geh geradeaus in Richtung „M 04“.'],
    ['Türschild M 04', 'M 04', '♪', 'Türschild M 04 mit einer Musiknote.',
      'Bleib bei der Tür mit dem Notensymbol und dem Schild „M 04“ stehen.'],
    ['Wegweiser Räume A', 'RÄUME A', '←', 'Wegweiser mit Pfeil nach links zu den Räumen A.',
      'Bieg beim Schild „Räume A“ links ab.'],
    ['Wegweiser A 02', 'A 02', '↑', 'Wegweiser mit Pfeil geradeaus zu A 02.',
      'Geh geradeaus in Richtung „A 02“.'],
    ['Türschild A 02', 'A 02', '', 'Türschild mit der Aufschrift A 02.',
      'Bleib bei der Tür mit dem Schild „A 02“ stehen.'],
    ['Wegweiser Demo-Service', 'SERVICE', '→', 'Wegweiser mit Pfeil nach rechts zur Demo-Servicestelle.',
      'Bieg beim Schild „Service“ rechts ab.'],
    ['Wegweiser S 01', 'S 01', '↑', 'Wegweiser mit Pfeil geradeaus zu S 01.',
      'Geh geradeaus bis zur Demo-Servicestelle.'],
    ['Türschild S 01', 'S 01', '', 'Türschild mit der Aufschrift S 01.',
      'Geh zum Schild „S 01“.'],
  ];
  const routeSteps: Step[] = [];
  for (const [label, sign, symbol, alt, instruction] of scenes) {
    // Abstract signage samples for the fiction-only demo. No corridor photograph.
    const picture = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="810" viewBox="0 0 1440 810">
      <rect width="1440" height="810" fill="#e1e9dc"/><path d="M0 705H1440V810H0Z" fill="#cad6c9"/>
      <path d="M0 160H1440M0 649H1440M240 0V810M1199 0V810" stroke="#d4dfd1" stroke-width="2"/>
      <rect x="260" y="221" width="940" height="350" rx="8" fill="#b9c9b9"/>
      <rect x="247" y="205" width="940" height="350" rx="6" fill="#19383c"/>
      <path d="M247 205H271V555H247Z" fill="#3c8030"/>
      ${symbol ? '<path d="M920 250V513" stroke="#729083" stroke-width="2"/>' : ''}
      <text x="${symbol ? 322 : 717}" y="419" text-anchor="${symbol ? 'start' : 'middle'}" fill="#fff" font-family="sans-serif" font-size="108" font-weight="700">${sign}</text>
      <text x="1045" y="428" text-anchor="middle" fill="#cbe5bd" font-family="sans-serif" font-size="145">${symbol}</text>
      <text x="721" y="755" text-anchor="middle" fill="#3c5950" font-family="sans-serif" font-size="29" font-weight="700" letter-spacing="5">DEMO · WEGBESCHILDERUNG</text></svg>`);
    const png = await sharp(picture).png().toBuffer();
    const photo_id = await savePhoto(png, `Demo · ${label}`);
    routeSteps.push({ photo_id, alt, instruction });
  }
  transaction(() => {
    for (const [id, label, floor] of sources) {
      write('INSERT INTO start_points VALUES (?, ?, ?, ?, 1, 1, 1)', id, label, 'Demo-Trakt', floor);
    }
    for (const [id, name, room, floor, keywords, landmark, start] of targets) {
      write('INSERT INTO destinations VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1)', id, name, room, floor, keywords, landmark, start);
    }
    const routes: [string, string, string, number[], boolean][] = [
      ['demo-leseweg', 'demo-eingang', 'demo-leseraum', [0, 1, 2, 3], true],
      ['demo-musikweg', 'demo-eingang', 'demo-musikzimmer', [4, 5, 6], true],
      ['demo-atelierweg', 'demo-eingang', 'demo-atelier', [7, 8, 9], true],
      ['demo-serviceweg', 'demo-eingang', 'demo-servicestelle', [10, 11, 12], true],
      ['demo-forum-musik', 'demo-forum', 'demo-musikzimmer', [4, 5, 6], true],
      ['demo-stiege-lesen', 'demo-stiege', 'demo-leseraum', [1, 2, 3], true],
      ['demo-galerie-lesen', 'demo-galerie', 'demo-leseraum', [1, 2, 3], true],
      ['demo-lernecke-lesen', 'demo-lernecke', 'demo-leseraum', [1, 2, 3], true],
      ['demo-entwurf', 'demo-eingang', 'demo-labor', [], false],
    ];
    for (const [id, start, target, positions, live] of routes) {
      write('INSERT INTO routes(id, start_id, target_id) VALUES (?, ?, ?)', id, start, target);
      replaceDraft(id, positions.map(position => routeSteps[position]));
      if (live) publish(routeById(id)!, false, 'demo-seed');
    }
    write('INSERT INTO settings VALUES (?, ?)', 'demo_seed', '1');
  });
  console.log('Demo angelegt: fünf fiktive Startpunkte, zwölf Ziele, acht veröffentlichte Wege und ein Entwurf.');
}
