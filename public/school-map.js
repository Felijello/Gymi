const layout = document.querySelector('[data-school]');
if (layout) {
  const data = JSON.parse(layout.dataset.school);
  const levels = { eg: 'Erdgeschoss', og: 'Obergeschoss' };
  const svg = layout.querySelector('.school-svg');
  const stage = layout.querySelector('.school-map-stage');
  const disclosure = layout.querySelector('.school-map-disclosure');
  const floorLinks = [...layout.querySelectorAll('[data-floor]')];
  const refocus = layout.querySelector('[data-map-zoom="route"]');
  const showRefocus = (show = true) => { if (refocus) refocus.hidden = !show; };
  let floor = data.floor;
  let step = data.step;
  let view = svg.getAttribute('viewBox').split(' ').map(Number);
  let camera = view;
  let frame = 0;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const setView = next => {
    view = next;
    svg.setAttribute('viewBox', next.join(' '));
    const scale = stage.clientWidth / next[2];
    svg.dataset.detail = scale < .48 ? 'overview' : scale < 1.05 ? 'route' : 'close';
  };
  function fit([x, y, width, height]) {
    const ratio = stage.clientWidth / stage.clientHeight || 1;
    const w = Math.max(width, height * ratio);
    const h = Math.max(height, width / ratio);
    return [x - (w - width) / 2, y - (h - height) / 2, w, h];
  }
  function focusMap(box, animate = true) {
    window.cancelAnimationFrame(frame);
    camera = box;
    if (!stage.clientWidth || !stage.clientHeight) return;
    const target = fit(box);
    if (!animate || reduceMotion.matches) return setView(target);
    const from = view.slice();
    const begin = window.performance.now();
    function draw(now) {
      const percent = Math.min(1, (now - begin) / 320);
      const ease = 1 - (1 - percent) ** 3;
      setView(from.map((value, i) => value + (target[i] - value) * ease));
      if (percent < 1) frame = window.requestAnimationFrame(draw);
    }
    frame = window.requestAnimationFrame(draw);
  }
  function moveMap(box) {
    camera = box;
    setView(box);
    showRefocus();
  }
  const routeBox = () => data.steps[step]?.floor === floor ? data.steps[step].view : data.views[floor];
  function selectFloor(next) {
    floor = next;
    layout.querySelector('[data-map-floor-name]').textContent = levels[floor];
    layout.querySelector('#school-svg-title').textContent = 'Raumplan · ' + levels[floor];
    layout.querySelectorAll('[data-plan-floor]').forEach(group => group.classList.toggle('plan-hide', group.dataset.planFloor !== floor));
    floorLinks.forEach(link => link.setAttribute('aria-current', String(link.dataset.floor === floor)));
  }
  function address(selectedFloor) {
    const url = new window.URL(data.routes[step] || location.href, location.origin);
    if (selectedFloor) url.searchParams.set('etage', selectedFloor);
    else url.searchParams.delete('etage');
    window.history.pushState({ gymSchoolMap: true }, '', url);
  }

  const nextLink = layout.querySelector('[data-guide-next]');
  const backLink = layout.querySelector('[data-guide-back]');
  const resetLink = layout.querySelector('[data-guide-reset]');
  function selectStep(index, chosenFloor, updateUrl = false) {
    const item = data.steps[index];
    if (!item) return;
    step = index;
    selectFloor(chosenFloor || item.floor);
    layout.querySelector('.school-guide-top strong').textContent = data.steps.length === 1 ? 'Ankunft' : 'Schritt ' + (step + 1) + ' von ' + data.steps.length;
    layout.querySelector('[data-guide-floor]').textContent = levels[item.floor];
    layout.querySelector('[data-guide-icon]').innerHTML = item.icon;
    layout.querySelector('[data-guide-title]').textContent = item.title;
    layout.querySelector('[data-guide-detail]').textContent = item.detail;
    layout.querySelectorAll('.school-progress span').forEach((part, i) => part.classList.toggle('done', i <= step));
    layout.querySelectorAll('[data-plan-step]').forEach(path => path.classList.toggle('plan-current', Number(path.dataset.planStep) === step));
    layout.querySelectorAll('[data-guide-jump]').forEach(link => {
      if (Number(link.dataset.guideJump) === step) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    });
    backLink.hidden = step === 0;
    backLink.href = data.routes[step - 1] ?? data.routes[0];
    const last = step === data.steps.length - 1;
    nextLink.hidden = last;
    nextLink.href = data.routes[step + 1] ?? data.routes[step];
    nextLink.querySelector('span').textContent = step === data.steps.length - 2 ? 'Ankunft anzeigen' : 'Weiter';
    resetLink.hidden = !last;
    if (last && document.activeElement === nextLink) resetLink.focus({ preventScroll: true });
    if (!step && document.activeElement === backLink) nextLink.focus({ preventScroll: true });
    focusMap(routeBox());
    showRefocus(floor !== item.floor);
    if (updateUrl) address();
  }

  function regularClick(event) {
    return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  }
  layout.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || !regularClick(event)) return;
    if (link.dataset.floor) {
      event.preventDefault();
      if (link.dataset.floor === floor) return;
      selectFloor(link.dataset.floor);
      focusMap(routeBox());
      showRefocus(data.steps[step]?.floor !== floor);
      address(floor);
    } else if (link.dataset.guideJump !== undefined || link === backLink || link === nextLink) {
      event.preventDefault();
      selectStep(link === backLink ? step - 1 : link === nextLink ? step + 1 : Number(link.dataset.guideJump), undefined, true);
    }
  });
  window.addEventListener('popstate', () => {
    const url = new window.URL(location.href);
    const selected = url.searchParams.get('etage');
    const chosen = Object.hasOwn(levels, selected) ? selected : undefined;
    if (data.steps.length) {
      const index = Number(url.searchParams.get('schritt') ?? '1') - 1;
      selectStep(data.steps[index] ? index : 0, chosen);
    } else {
      selectFloor(chosen ?? data.floor);
      focusMap(routeBox());
    }
  });

  function zoom(factor, x = 0.5, y = 0.5) {
    window.cancelAnimationFrame(frame);
    const [left, top, w, h] = view;
    const max = fit(data.all[floor])[2] * 1.65;
    const next = Math.max(100, Math.min(max, w * factor));
    const actual = next / w;
    moveMap([left + (w - next) * x, top + h * (1 - actual) * y, next, h * actual]);
  }
  layout.querySelector('[data-zoom]').hidden = false;
  const overviewTools = layout.querySelector('[data-overview-tools]');
  if (overviewTools) overviewTools.hidden = false;
  showRefocus(data.steps[step]?.floor !== floor);
  layout.querySelectorAll('[data-map-zoom]').forEach(button => button.addEventListener('click', () => {
    const command = button.dataset.mapZoom;
    if (command === 'all') {
      focusMap(data.all[floor]);
      showRefocus();
    }
    if (command === 'route') {
      selectFloor(data.steps[step].floor);
      focusMap(routeBox());
      showRefocus(false);
      stage.focus({ preventScroll: true });
      const url = new window.URL(location.href);
      url.searchParams.delete('etage');
      window.history.replaceState(window.history.state, '', url);
    }
    if (command === 'in') zoom(0.76);
    if (command === 'out') zoom(1.32);
  }));
  svg.addEventListener('wheel', event => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    const rect = svg.getBoundingClientRect();
    zoom(event.deltaY < 0 ? 0.9 : 1.11, (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
  }, { passive: false });

  const pointers = new Map();
  const measure = () => {
    const [a, b] = [...pointers.values()];
    return !b ? a : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])];
  };
  svg.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    window.cancelAnimationFrame(frame);
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    svg.setPointerCapture(event.pointerId);
    svg.classList.add('dragging');
  });
  svg.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    const before = measure();
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    const after = measure();
    const rect = svg.getBoundingClientRect();
    if (before[2] > 4 && after[2] > 4) {
      zoom(before[2] / after[2], (after[0] - rect.left) / rect.width, (after[1] - rect.top) / rect.height);
    }
    const [x, y, w, h] = view;
    const centerX = x + w / 2 - (after[0] - before[0]) / rect.width * w;
    const centerY = y + h / 2 - (after[1] - before[1]) / rect.height * h;
    moveMap([Math.max(45, Math.min(1080, centerX)) - w / 2, Math.max(20, Math.min(1050, centerY)) - h / 2, w, h]);
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    svg.addEventListener(event, e => {
      pointers.delete(e.pointerId);
      if (!pointers.size) svg.classList.remove('dragging');
    });
  }
  if (disclosure && !disclosure.open && layout.classList.contains('school-home') && window.matchMedia('(max-width: 760px)').matches) {
    disclosure.open = true;
    setTimeout(() => focusMap(routeBox(), false), 0);
  }
  focusMap(routeBox(), false);
  disclosure?.querySelector('summary').addEventListener('click', event => {
    const preview = event.target.closest('[data-preview-floor]');
    if (preview) selectFloor(preview.dataset.previewFloor);
  });
  disclosure?.addEventListener('toggle', () => {
    if (disclosure.open) focusMap(data.all[floor], false);
  });
  new window.ResizeObserver(() => focusMap(camera, false)).observe(stage);
  const sheet = layout.classList.contains('has-route') ? layout.querySelector('.school-guide') : layout.querySelector('.school-planner');
  if (sheet) {
    const updateSheetHeight = () => document.documentElement.style.setProperty('--sheet-height', sheet.getBoundingClientRect().height + 'px');
    new window.ResizeObserver(updateSheetHeight).observe(sheet);
    updateSheetHeight();
  }


  function searchTokens(value) {
    const text = value.toLocaleLowerCase('de-AT').normalize('NFC');
    return [text, text.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')]
      .map(term => term.normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/[^\p{L}\p{N}]+/gu, ''));
  }
  function wordRank(word, token) {
    if (!word) return Infinity;
    if (word === token) return 0;
    if (token.startsWith(word)) return 1;
    if (token.includes(word)) return 2;
    if (word.length < 5 || Math.abs(word.length - token.length) > 1) return Infinity;
    let i = 0, j = 0, edits = 0;
    while (i < word.length && j < token.length) {
      if (word[i] === token[j]) { i++; j++; continue; }
      if (++edits > 1) return Infinity;
      if (word.length >= token.length) i++;
      if (token.length >= word.length) j++;
    }
    return edits + word.length - i + token.length - j <= 1 ? 3 : Infinity;
  }
  const tokenize = option => ({ ...option, tokens: [...option.aliases, option.label].flatMap(searchTokens) });
  const options = data.options.map(tokenize);
  const teachers = (data.teachers ?? []).map(tokenize);
  const form = layout.querySelector('.school-form');
  const teacherResult = layout.querySelector('[data-teacher-result]');
  let pickedTeacher;
  function showTeacher(option) {
    if (!teacherResult) return;
    pickedTeacher = option?.teacher ? option : undefined;
    teacherResult.hidden = !pickedTeacher;
    teacherResult.textContent = pickedTeacher ? pickedTeacher.info +
      (pickedTeacher.target ? '' : ' · Für diesen Raum bitte der Beschilderung folgen.') : '';
  }
  function openTeacher(teacher) {
    showTeacher(teacher);
    if (!teacher.target) return;
    const url = new window.URL('/', location.origin);
    url.searchParams.set('von', layout.querySelector('#von').value);
    url.searchParams.set('nach', teacher.target);
    url.searchParams.set('anlass', 'elternsprechtag');
    window.location.assign(url.href);
  }
  form.addEventListener('submit', event => {
    const input = layout.querySelector('#nach');
    if (!input || !teachers.length) return;
    const terms = searchTokens(input.value).filter(Boolean);
    const text = input.value.trim();
    const codeMatches = teachers.filter(option => option.code && text.toUpperCase() === option.code);
    const exact = codeMatches.length ? codeMatches : teachers.filter(option => searchTokens(option.label).some(token => terms.includes(token)));
    const teacher = pickedTeacher?.label === input.value ? pickedTeacher : exact.length === 1 ? exact[0] : undefined;
    if (!teacher) return;
    event.preventDefault();
    openTeacher(teacher);
  });
  const submit = layout.querySelector('.school-form button[type="submit"]');
  submit.addEventListener('pointerdown', event => {
    if (document.activeElement?.matches('.school-input input')) event.preventDefault();
  });
  for (const id of ['von', 'nach']) {
    const input = layout.querySelector('#' + id);
    const list = layout.querySelector('#' + id + '-choices');
    let items = [];
    let selected = -1;
    const close = () => {
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      selected = -1;
    };
    input.removeAttribute('list');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    close();
    function choose(option) {
      input.value = option.label;
      close();
      if (id === 'nach' && option.teacher) openTeacher(option);
      else if (id === 'nach') showTeacher();
    }
    function render() {
      const terms = searchTokens(input.value).filter(Boolean);
      const grade = /^[1-8]$/.test(input.value.trim()) ? terms[0] : '';
      const rank = option => option.tokens.some(token => terms.includes(token)) ? 0
        : option.tokens.some(token => terms.some(term => token.startsWith(term))) ? 1 : 2;
      const byGrade = grade ? options.filter(option => option.tokens.some(token => token[0] === grade && /^[1-8][a-z]$/.test(token)))
        .sort((a, b) => a.label.localeCompare(b.label, 'de-AT')) : [];
      const nameParts = input.value.match(/[\p{L}\p{M}]+/gu)?.map(searchTokens) ?? [];
      const matchingTeachers = id === 'nach' && nameParts.length && !/\d/u.test(input.value)
        ? teachers.map(option => ({ option, rank: option.code === input.value.trim().toUpperCase() ? -1 : nameParts.reduce((sum, part) => sum +
          Math.min(...option.tokens.flatMap(token => part.map(word => wordRank(word, token)))), 0) }))
          .filter(match => Number.isFinite(match.rank)).sort((a, b) => a.rank - b.rank ||
            a.option.label.localeCompare(b.option.label, 'de-AT')).map(match => match.option)
        : [];
      const matchingRooms = options.filter(option => option.tokens.some(token => terms.some(term => token.includes(term))))
        .sort((a, b) => rank(a) - rank(b));
      items = byGrade.length ? byGrade : !terms.length ? options.slice(0, 7)
        : [...matchingTeachers, ...matchingRooms.slice(0, 7)];
      list.replaceChildren(...items.map((option, index) => {
        const row = document.createElement('button');
        row.type = 'button';
        row.tabIndex = -1;
        row.id = id + '-option-' + index;
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', 'false');
        const label = document.createElement('strong');
        label.textContent = option.label;
        const info = document.createElement('small');
        info.textContent = option.info;
        row.append(label, info);
        row.addEventListener('mousedown', event => event.preventDefault());
        row.addEventListener('click', () => {
          choose(option);
          input.blur();
        });
        return row;
      }));
      selected = -1;
      input.removeAttribute('aria-activedescendant');
      list.hidden = items.length === 0;
      input.setAttribute('aria-expanded', String(!list.hidden));
    }
    input.addEventListener('input', () => {
      if (id === 'nach') showTeacher();
      render();
    });
    input.addEventListener('focus', render);
    input.addEventListener('click', () => { if (list.hidden) render(); });
    // Touch browsers can blur the input before dispatching the option's click.
    document.addEventListener('click', event => {
      if (event.target !== input && !list.contains(event.target)) close();
    });
    document.addEventListener('focusin', event => {
      if (event.target !== input && event.target !== submit && !list.contains(event.target)) close();
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Tab') close();
      if (event.key === 'Escape' && !list.hidden) {
        event.preventDefault();
        close();
      }
      if (event.key === 'Enter' && !list.hidden && selected >= 0) {
        event.preventDefault();
        choose(items[selected]);
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      if (list.hidden) render();
      if (!items.length) return;
      event.preventDefault();
      selected = selected < 0 ? (event.key === 'ArrowDown' ? 0 : items.length - 1)
        : (selected + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      [...list.children].forEach((item, index) => item.setAttribute('aria-selected', String(index === selected)));
      input.setAttribute('aria-activedescendant', list.children[selected].id);
      list.children[selected].scrollIntoView({ block: 'nearest' });
    });
  }
  const swap = layout.querySelector('[data-swap]');
  if (swap) swap.hidden = false;
  swap?.addEventListener('click', () => {
    const start = layout.querySelector('#von');
    const end = layout.querySelector('#nach');
    if (!end.value.trim()) return end.focus();
    showTeacher();
    [start.value, end.value] = [end.value, start.value];
  });
}
