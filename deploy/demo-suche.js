import { searchMatches } from './search.js';

const source = document.querySelector('#demo-suche-daten');
const queryValues = new URLSearchParams(location.search).getAll('q');
const query = queryValues[0]?.trim();

function element(tag, value = '', className = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = value;
  return node;
}

if (source && (query || queryValues.length > 1)) {
  const targets = JSON.parse(source.content.textContent);
  const results = document.querySelector('.results');
  const searchForm = document.querySelector('.search-form');
  const title = document.querySelector('#results-title');
  const links = Array.from(results.querySelectorAll('.directory li'));
  const invalid = queryValues.length > 1 || queryValues[0].length > 80;
  const filter = invalid ? [] : targets.filter(item => searchMatches(item.fields, query));
  const available = new Set(filter.filter(item => item.reachable).map(item => item.path));
  searchForm.querySelector('input').value = query.slice(0, 80);
  const reset = element('a', 'Suche löschen', 'clear-search');
  reset.href = location.pathname;
  searchForm.append(reset);
  title.textContent = 'Suchergebnisse';
  const count = title.nextElementSibling;
  if (count) count.textContent = available.size ? `${available.size} ${available.size === 1 ? 'Ziel' : 'Ziele'}` : '';
  for (const row of links) {
    const path = new URL(row.querySelector('a').href).pathname;
    row.hidden = !available.has(path);
  }
  if (!available.size) results.querySelector('.directory')?.remove();
  if (!filter.length) {
    results.append(element('p', invalid ? 'Gib höchstens 80 Zeichen ein.' : 'Kein Ziel gefunden. Versuch einen anderen Namen oder die Raumnummer.', 'notice'));
  }
  const unreachable = filter.filter(item => !item.reachable);
  if (unreachable.length) {
    const box = element('div', '', 'unavailable');
    const list = element('ul');
    for (const target of unreachable) {
      list.append(element('li', target.name + (target.room ? ` · Raum ${target.room}` : '')));
    }
    const change = element('a', 'Startpunkt wechseln');
    change.href = '/';
    box.append(element('h3', 'Von diesem Startpunkt gibt es noch keinen bestätigten Weg'), list, change);
    results.append(box);
  }
}
