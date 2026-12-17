(() => {
  const controls = document.querySelector('[data-evening-controls]');
  if (!controls) return;
  const input = controls.querySelector('input');
  const cards = [...document.querySelectorAll('[data-evening-entry]')];
  const count = document.querySelector('[data-evening-count]');
  const empty = document.querySelector('[data-evening-empty]');
  const fold = value => value.toLocaleLowerCase('de-AT').normalize('NFD')
    .replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const normalized = value => [fold(value), fold(value.toLocaleLowerCase('de-AT')
    .replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue'))];
  const names = cards.map(card => normalized(card.dataset.name + ' ' + (card.dataset.code || '')));

  function update() {
    const terms = fold(input.value).split(/\s+/).filter(Boolean);
    const code = input.value.trim().toUpperCase();
    const byCode = cards.some(card => card.dataset.code && card.dataset.code === code);
    let shown = 0;
    cards.forEach((card, index) => {
      const match = byCode ? card.dataset.code === code : terms.every(term => names[index].some(name => name.includes(term)));
      card.hidden = !match;
      shown += Number(match);
    });
    count.textContent = shown === 1 ? '1 Eintrag' : shown + ' Einträge';
    empty.hidden = shown > 0;
  }
  input.addEventListener('input', update);
  controls.hidden = false;
  update();
})();
