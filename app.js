(function () {
  'use strict';
  const formulas = window.QUESTIONS || [];
  const app = document.getElementById('app');
  const LETTERS = ['1', '2', '3', '4', '5'];
  const PER_Q_SECONDS = 30;
  const editionLabel = year => year === 'otp' ? 'Online Test Pad · новые вопросы'
    : year === 'extra' ? 'Авторские вопросы'
    : year === '2023' ? 'Письменное тестирование 2023' : 'КГМУ ' + year;

  function originalQuestion(q) {
    if (!q.original) return '';
    const options = q.original.a.map(option => '<li>' + esc(option) + '</li>').join('');
    return '<details class="explanation"><summary>Исходное задание из методички</summary>' +
      esc(q.original.q) + '<ol>' + options + '</ol></details>';
  }

  const subjects = {
    biochemistry: {
      title: 'Биохимия',
      description: 'Тесты КГМУ для стоматологов. Совпадающие задания объединены. Ответы и пояснения составлены для тренажёра без официального ключа.',
      questions: window.BIOCHEMISTRY_QUESTIONS
    },
    physiology: {
      title: 'Физиология',
      description: '686 заданий из двух сборников, 20 из Online Test Pad и 50 дополнительных вопросов. Повторы объединены. В режиме заучивания можно выбрать сборник. Ответы учебные.',
      questions: window.PHYSIOLOGY_QUESTIONS || []
    }
  };
  let subject = '';
  let Q = formulas;
  let byId = new Map();
  const subjectRoute = (mode = '') => [subject, mode].filter(Boolean).join('/') || 'formulas';

  // ---------- storage (per-device conveniences, safe if unavailable) ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const studyKey = key => subject ? `mf_${subject}_${key}` : `mf_${key}`;
  function savedIds(key) {
    const saved = store.get(studyKey(key), []);
    const ids = new Set(Array.isArray(saved) ? saved : []);
    return new Set(Q.filter(q => ids.has(q.id) || q.aliases?.some(id => ids.has(id))).map(q => q.id));
  }
  const mistakes = () => savedIds('mistakes');
  const saveMistakes = s => store.set(studyKey('mistakes'), [...s]);
  function learned() {
    return savedIds('learned');
  }

  // ---------- theme ----------
  const root = document.documentElement;
  const savedTheme = store.get('mf_theme', null);
  if (savedTheme) root.dataset.theme = savedTheme;
  document.getElementById('themeBtn').addEventListener('click', () => {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    store.set('mf_theme', root.dataset.theme);
  });

  // ---------- helpers ----------
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function formula(q) {
    if (!q.img && !q.diagram) return '';
    const src = q.diagram ? `img/exam/${q.diagram}.jpg` : `img/${q.img}.png`;
    const alt = q.diagram ? 'Схема из методички' : 'Формула к вопросу ' + q.id;
    return `<button type="button" class="formula" data-zoom="${src}" aria-label="Увеличить изображение"><img src="${src}" alt="${alt}" loading="lazy"></button>`;
  }
  const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
  const progress = count => `
    <div class="qhead"><span>Выучено ${count} из ${Q.length}</span><span>${pct(count, Q.length)}%</span></div>
    <div class="bar" role="progressbar" aria-label="${subject ? 'Выучено вопросов' : 'Выучено формул'}" aria-valuemin="0" aria-valuemax="${Q.length}" aria-valuenow="${count}"><i style="width:${pct(count, Q.length)}%"></i></div>`;
  const plural = (n, one, few, many) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
  let cleanup = null; // per-screen teardown (timers, key handlers)
  function screen(html) {
    if (cleanup) { cleanup(); cleanup = null; }
    app.innerHTML = `<div class="fade">${html}</div>`;
    window.scrollTo(0, 0);
  }

  // zoom any formula
  document.addEventListener('click', e => {
    const z = e.target.closest('[data-zoom]');
    if (z && !z.closest('.zoom')) {
      const ov = document.createElement('div');
      ov.className = 'zoom';
      ov.innerHTML = `<div class="formula"><img src="${esc(z.dataset.zoom)}" alt="Изображение крупно"></div>`;
      ov.addEventListener('click', () => ov.remove());
      document.body.appendChild(ov);
      return;
    }
    const go = e.target.closest('[data-go]');
    if (go) {
      const target = go.dataset.go === 'home' ? '' : '#/' + go.dataset.go;
      if (location.hash === target || (!target && location.hash === '#')) route(); else location.hash = target;
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.zoom').forEach(z => z.remove()); });

  // ---------- home ----------
  function home() {
    screen(`
      <section class="hero"><h1>Что хотите <em>изучать?</em></h1></section>
      <nav class="modes" aria-label="Выбор предмета">
        <button class="mode" data-go="formulas">
          <span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2 21 7v10l-9 5-9-5V7Z M7 9l5-3m5 3v6m-5 3-5-3"/></svg></span>
          <h2>Формулы</h2><p>Узнавайте вещества по структурным формулам.</p>
        </button>
        <button class="mode" data-go="biochemistry">
          <span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 3h8m-6 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8"/></svg></span>
          <h2>Биохимия</h2><p>Решайте задания из сборников КГМУ.</p>
        </button>
        <button class="mode" data-go="physiology">
          <span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M2 12h5l3-9 4 18 3-9h5"/></svg></span>
          <h2>Физиология</h2><p>Проходите тесты по темам и сборникам.</p>
        </button>
      </nav>`);
  }

  function studyStats() {
    const m = mistakes().size;
    const best = store.get(studyKey('best'), null);
    return `${progress(learned().size)}
        <div class="stats">
          <div class="stat"><b>${m}</b><span>${plural(m, 'ошибка', 'ошибки', 'ошибок')} на повторение</span></div>
          <div class="stat"><b>${best == null ? '—' : best + '%'}</b><span>лучший экзамен</span></div>
        </div>`;
  }

  function formulaSection() {
    screen(`
      <section class="hero">
        <h1>Формулы</h1>
        <p>Узнайте вещество по структурной формуле. Всего заданий — ${Q.length}.</p>
        ${studyStats()}
      </section>
      <section class="modes">
        <button class="mode" data-go="train"><div class="ic">✎</div><h3>Заучивание</h3><p>Выберите ответ и сразу узнайте, верен ли он. Ошибки сохраняются для повторения.</p></button>
        <button class="mode" data-go="exam"><div class="ic">⏱</div><h3>Экзамен</h3><p>Как в программе: случайные вопросы, ${PER_Q_SECONDS} секунд на ответ, итог и зачёт в конце.</p></button>
        <button class="mode" data-go="browse"><div class="ic">⌗</div><h3>Все формулы</h3><p>Каталог с поиском и правильными ответами. Можно скрыть ответы и учить как карточки.</p></button>
      </section>
      <div class="row"><button class="btn ghost" data-go="home">На главную</button></div>`);
  }

  // ---------- exam preparation ----------
  function preparation() {
    const { title, description } = subjects[subject];
    const pending = subjects[subject].questions.filter(q => q.c === null);
    screen(`
      <section class="hero">
        <h1>${title}</h1>
        <p>${description} Всего заданий — ${Q.length + pending.length}.${pending.length ? ' С проверкой ответа — ' + Q.length + '.' : ''}</p>
        ${studyStats()}
      </section>
      <section class="modes" aria-label="Режимы подготовки">
        <button class="mode" data-go="${subject}/train"><h3>Заучивание</h3><p>Объяснение после каждого ответа. Ошибки сохраняются для повторения.</p></button>
        <button class="mode" data-go="${subject}/exam"><h3>Пробный экзамен</h3><p>Случайные вопросы. Результат и разбор ошибок в конце.</p></button>
      </section>
      ${pending.length ? `<details class="panel">
        <summary>Задания без однозначного ключа (${pending.length})</summary>
        <p>Выберите вариант и откройте пояснение. Эти задания не влияют на результат экзамена.</p>
        ${pending.map(q => `<section class="card">
          <p class="qtext">${esc(q.q)}</p>${formula(q)}
          ${q.a.map(answer => `<label class="switch"><input type="radio" name="review-${q.id}">${esc(answer)}</label>`).join('')}
          <details class="explanation"><summary>Пояснение</summary>${esc(q.explanation)}</details>
          <small>${esc(q.source)}</small>
        </section>`).join('')}
      </details>` : ''}
      <div class="row"><button class="btn ghost" data-go="home">На главную</button></div>`);
  }

  // ---------- quiz setup ----------
  function setup(mode) {
    const isExam = mode === 'exam';
    const known = learned();
    const mset = mistakes();
    const sources = [
      { label: 'Не выученные', questions: Q.filter(q => !known.has(q.id)) },
      { label: subject ? 'Все вопросы' : 'Все формулы', questions: Q },
      { label: 'На повторение', questions: Q.filter(q => mset.has(q.id)) }
    ];
    let source = isExam || !sources[0].questions.length ? 1 : 0;
    let count = isExam ? 10 : 20, timer = true, topic = '', edition = '';
    const counts = subject ? [10, 20, 30, 'all'] : isExam ? [10, 20, 30, 50, 'all'] : [20, 50, 100, 'all'];
    const editions = isExam ? [] : subject === 'physiology' ? ['2020', '2023', 'otp', 'extra']
      : subject === 'biochemistry' ? ['2012', '2011', '2009'] : [];
    const render = () => {
      const byEdition = q => !edition || q.editions[edition];
      const topics = [...new Set(Q.filter(byEdition).map(q => q.topic).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
      if (topic && !topics.includes(topic)) topic = '';
      const pools = sources.map(item => item.questions.filter(q => byEdition(q) && (!topic || q.topic === topic)));
      if (!pools[source].length) source = 1;
      const questions = pools[source];
      screen(`
        <div class="panel">
          <h2>${subject ? subjects[subject].title + ' · ' : ''}${isExam ? (subject ? 'Пробный экзамен' : 'Экзамен') : 'Заучивание'}</h2>
          ${isExam ? '<p class="sub">Правильность ответов покажем только в конце.</p>' : `
            ${progress(known.size)}
            <div class="label">Какие вопросы</div>
            <div class="chips">
              ${sources.map((item, i) => `<button class="chip" data-src="${i}" aria-pressed="${source === i}" ${pools[i].length ? '' : 'disabled'}>${item.label} (${pools[i].length})</button>`).join('')}
            </div>`}
          ${editions.length ? `<label class="prep-field">Порядок вопросов<select class="search" id="quiz-edition">
            <option value="">Случайный</option>${editions.map(year => `<option value="${year}" ${year === edition ? 'selected' : ''}>${editionLabel(year)}</option>`).join('')}
          </select></label>` : ''}
          ${topics.length ? `<label class="prep-field">Тема<select class="search" id="quiz-topic">
            <option value="">Все темы</option>${topics.map(item => `<option ${item === topic ? 'selected' : ''}>${esc(item)}</option>`).join('')}
          </select></label>` : ''}
          <div class="label">Количество вопросов</div>
          <div class="chips">${counts.filter(c => !subject || c === 'all' || c <= questions.length).map(c => `<button class="chip" data-count="${c}" aria-pressed="${count === c || (c === 'all' && subject && count > questions.length)}">${c === 'all' ? 'Все (' + questions.length + ')' : c}</button>`).join('')}</div>
          ${isExam ? `<label class="switch"><input type="checkbox" id="tmr" ${timer ? 'checked' : ''}> Ограничение ${PER_Q_SECONDS} с на вопрос</label>` : ''}
          <div class="row">
            <button class="btn" id="start" ${questions.length ? '' : 'disabled'}>Начать</button>
            <button class="btn ghost" data-go="${subjectRoute()}">Назад</button>
          </div>
        </div>`);
      app.querySelectorAll('[data-src]').forEach(b => b.onclick = () => { source = +b.dataset.src; render(); });
      app.querySelectorAll('[data-count]').forEach(b => b.onclick = () => { count = b.dataset.count === 'all' ? 'all' : +b.dataset.count; render(); });
      const t = document.getElementById('tmr');
      if (t) t.onchange = () => { timer = t.checked; };
      const editionSelect = document.getElementById('quiz-edition');
      if (editionSelect) editionSelect.onchange = () => { edition = editionSelect.value; render(); document.getElementById('quiz-edition').focus(); };
      const topicSelect = document.getElementById('quiz-topic');
      if (topicSelect) topicSelect.onchange = () => { topic = topicSelect.value; render(); document.getElementById('quiz-topic').focus(); };
      document.getElementById('start').onclick = () => {
        const ordered = edition
          ? questions.slice().sort((a, b) => a.editions[edition][0] - b.editions[edition][0])
          : shuffle(questions);
        const list = ordered.slice(0, count === 'all' ? questions.length : count);
        quiz({ mode, list, timer: isExam && timer, edition });
      };
    };
    render();
  }

  // ---------- quiz ----------
  function quiz({ mode, list, timer, repeatList = list, edition = '' }) {
    const isExam = mode === 'exam';
    const state = { i: 0, results: [], started: Date.now() };
    let tick = null, answered = false, order = [], qStart = 0;

    const keyHandler = e => {
      if (document.querySelector('.zoom')) return;
      const n = LETTERS.indexOf(e.key);
      if (n >= 0 && (!answered || isExam)) { const b = app.querySelector(`.ans[data-i="${n}"]`); if (b) b.click(); }
      else if ((e.key === 'Enter' || e.key === ' ') && answered) { e.preventDefault(); const nx = document.getElementById('next'); if (nx) nx.click(); }
    };
    document.addEventListener('keydown', keyHandler);
    const stop = () => { clearInterval(tick); document.removeEventListener('keydown', keyHandler); };

    function show() {
      clearInterval(tick);
      const q = list[state.i];
      answered = false;
      order = shuffle([0, 1, 2, 3, 4].filter(k => q.a[k]));
      qStart = Date.now();
      const left = PER_Q_SECONDS;
      app.innerHTML = `<div class="fade">
        ${isExam ? '' : `<div id="study-progress" aria-live="polite">${progress(learned().size)}</div>`}
        <div class="qhead">
          <span>Вопрос ${state.i + 1} <span class="muted">из ${list.length}</span></span>
          ${timer ? `<span class="timer" id="tm">${left} с</span>` : ''}
        </div>
        <div class="bar"><i style="width:${state.i / list.length * 100}%"></i></div>
        <div class="card">
          ${edition ? `<small>${editionLabel(edition)} · № ${q.editions[edition].join(', ')}</small>` : ''}
          <p class="qtext">${esc(q.q)}</p>
          ${formula(q)}
          <div class="answers">${order.map((k, n) => `<button class="ans" data-i="${n}" data-k="${k}"><span class="k">${n + 1}</span><span>${esc(q.a[k])}</span></button>`).join('')}</div>
          ${isExam ? '' : '<div class="feedback" id="fb" role="status"></div>'}
          <div class="actions">
            <button class="btn ghost" id="quit">Завершить</button>
            <button class="btn" id="next" disabled>${state.i + 1 < list.length ? 'Дальше →' : 'Результат'}</button>
          </div>
          <div class="hint">Клавиши 1–${order.length} — выбрать ответ, Enter — дальше.${q.img || q.diagram ? ' Нажмите на изображение, чтобы увеличить.' : ''}</div>
        </div></div>`;
      app.querySelectorAll('.ans').forEach(b => b.onclick = () => choose(+b.dataset.k, b));
      document.getElementById('quit').onclick = () => finish(true);
      document.getElementById('next').onclick = next;
      if (timer) {
        tick = setInterval(() => {
          const s = PER_Q_SECONDS - Math.floor((Date.now() - qStart) / 1000);
          const el = document.getElementById('tm');
          if (el) { el.textContent = Math.max(0, s) + ' с'; el.classList.toggle('low', s <= 5); }
          if (s <= 0) { clearInterval(tick); if (!answered) choose(-1, null, true); next(); }
        }, 250);
      }
    }

    function choose(k, btn, timeout = false) {
      if (answered && !isExam) return;
      const q = list[state.i];
      const ok = k === q.c;
      const r = { id: q.id, chosen: k, ok, timeout, time: (Date.now() - qStart) / 1000 };
      state.results[state.i] = r;
      answered = true;
      const nextButton = document.getElementById('next');
      nextButton.disabled = false;
      if (isExam) {
        app.querySelectorAll('.ans').forEach(b => b.classList.toggle('sel', b === btn));
        return;
      }

      app.querySelectorAll('.ans').forEach(b => {
        b.disabled = true;
        if (+b.dataset.k === q.c) b.classList.add('ok');
        else if (b === btn) b.classList.add('bad');
      });
      const feedback = document.getElementById('fb');
      feedback.classList.add(ok ? 'ok' : 'bad');
      feedback.textContent = ok ? 'Верно!' : 'Неверно. Правильный ответ: ' + q.a[q.c];
      if (q.explanation || q.source) {
        const explanation = document.createElement('p');
        explanation.className = 'explanation';
        explanation.textContent = [q.explanation, q.source].filter(Boolean).join(' · ');
        feedback.appendChild(explanation);
        feedback.insertAdjacentHTML('beforeend', originalQuestion(q));
      }

      const known = learned();
      const mset = mistakes();
      if (ok) {
        known.add(q.id);
        mset.delete(q.id);
      } else {
        known.delete(q.id);
        mset.add(q.id);
      }
      store.set(studyKey('learned'), [...known]);
      saveMistakes(mset);
      document.getElementById('study-progress').innerHTML = progress(known.size);
      nextButton.focus({ preventScroll: true });
    }

    function next() {
      if (!state.results[state.i]) state.results[state.i] = { id: list[state.i].id, chosen: -1, ok: false, timeout: true, time: PER_Q_SECONDS };
      state.i++;
      if (state.i >= list.length) finish(false); else { show(); window.scrollTo(0, 0); }
    }

    function finish(early) {
      stop();
      const res = state.results.filter(Boolean);
      if (isExam) {
        const mset = mistakes();
        res.forEach(r => r.ok ? mset.delete(r.id) : mset.add(r.id));
        saveMistakes(mset);
      }
      if (!res.length) {
        location.hash = subject ? '#/' + subject : '';
        return;
      }
      results({ mode, list, repeatList, res, early, total: (Date.now() - state.started) / 1000 });
    }

    cleanup = stop;
    app.innerHTML = '';
    show();
  }

  // ---------- results ----------
  function grade(p) {
    if (p >= 80) return { pass: true, text: 'Зачтено · отлично' };
    if (p >= 65) return { pass: true, text: 'Зачтено · хорошо' };
    if (p > 50) return { pass: true, text: 'Зачтено · удовлетворительно' };
    return { pass: false, text: 'Не зачтено' };
  }
  function results({ mode, list, repeatList, res, early, total }) {
    const isExam = mode === 'exam';
    const right = res.filter(r => r.ok).length;
    const asked = res.length;
    const scored = isExam ? list.length : asked;
    const p = pct(right, scored);
    const g = grade(p);
    if (isExam && !early) { const best = store.get(studyKey('best'), null); if (best == null || p > best) store.set(studyKey('best'), p); }
    const wrong = res.filter(r => !r.ok);
    screen(`
      <div class="card result">
        <div class="ring" style="--p:${p}"><div>${p}%</div></div>
        ${isExam ? (subject ? '<h2>Пробный экзамен завершён</h2>' : `<div class="verdict ${g.pass ? 'pass' : 'fail'}">${g.text}</div>`) : `<h2>Заучивание завершено</h2>${progress(learned().size)}`}
        <div class="kv">
          <div><b>${right} / ${scored}</b><span>правильных ответов</span></div>
          <div><b>${asked}</b><span>было задано${early ? ' (досрочно)' : ''}</span></div>
          ${isExam ? `<div><b>${res.filter(r => r.timeout).length}</b><span>просрочено время</span></div>` : ''}
          <div><b>${Math.round(total)} с</b><span>всего · ${(total / Math.max(1, asked)).toFixed(1)} с на вопрос</span></div>
        </div>
        <div class="row" style="justify-content:center">
          ${isExam ? '' : `<button class="btn" id="repeat-set">Повторить этот набор (${repeatList.length})</button>`}
          <button class="btn ${isExam ? '' : 'ghost'}" id="again">${isExam ? 'Ещё раз' : 'Новый набор'}</button>
          ${wrong.length ? '<button class="btn ghost" id="redo">Повторить ошибки</button>' : ''}
          <button class="btn ghost" data-go="${subjectRoute()}">К разделу</button>
        </div>
      </div>
      ${wrong.length ? `<section class="review"><h3>Разбор ошибок (${wrong.length})</h3><div class="rev">
        ${wrong.map(r => { const q = byId.get(r.id); return `<div class="card ${q.img ? 'rev-item' : ''}">${q.img ? '' : `<p class="qtext">${esc(q.q)}</p>`}${formula(q)}<div>
          <div class="right">✓ ${esc(q.a[q.c])}</div>
          <div class="you">${r.chosen >= 0 ? '✗ Ваш ответ: ' + esc(q.a[r.chosen]) : '✗ Нет ответа (время вышло)'}</div>
          ${q.explanation || q.source ? `<p class="explanation">${esc([q.explanation, q.source].filter(Boolean).join(' · '))}</p>` : ''}${originalQuestion(q)}</div></div>`; }).join('')}
      </div></section>` : ''}`);
    document.getElementById('again').onclick = () => {
      const target = '#/' + subjectRoute(mode);
      if (location.hash === target) setup(mode); else location.hash = target;
    };
    const repeatSet = document.getElementById('repeat-set');
    if (repeatSet) repeatSet.onclick = () => quiz({ mode, list: shuffle(repeatList), timer: false });
    const redo = document.getElementById('redo');
    if (redo) redo.onclick = () => quiz({
      mode: 'train',
      list: shuffle(wrong.map(r => byId.get(r.id))),
      timer: false,
      repeatList: isExam ? undefined : repeatList
    });
  }

  // ---------- browse ----------
  function browse() {
    let hide = store.get('mf_hide', false), term = '';
    screen(`
      <section class="hero" style="padding-bottom:0"><button class="btn ghost" data-go="formulas">К разделу</button><h1>Все формулы</h1><p>Поиск по названию. Включите «Скрыть ответы», чтобы проверять себя: нажатие на размытое название покажет ответ.</p></section>
      <input class="search" id="s" type="search" placeholder="Например: цитрат, витамин, АТФ…" autocomplete="off">
      <label class="switch"><input type="checkbox" id="hide" ${hide ? 'checked' : ''}> Скрыть ответы</label>
      <div class="grid" id="grid"></div>`);
    const grid = document.getElementById('grid');
    const norm = s => s.toLowerCase().replace(/ё/g, 'е');
    const draw = () => {
      const t = norm(term.trim());
      const list = t ? Q.filter(q => norm(q.a[q.c]).includes(t)) : Q;
      grid.innerHTML = list.length ? list.map(q => `
        <div class="tile ${hide ? 'hidden-ans' : ''}">
          ${formula(q)}
          <div class="num">№ ${q.id}${q.q.startsWith('На рисунке') ? '' : ' · ' + esc(q.q)}</div>
          <div class="name">${esc(q.a[q.c])}</div>
        </div>`).join('') : '<div class="empty">Ничего не найдено</div>';
    };
    document.getElementById('s').oninput = e => { term = e.target.value; draw(); };
    document.getElementById('hide').onchange = e => { hide = e.target.checked; store.set('mf_hide', hide); draw(); };
    grid.addEventListener('click', e => { const n = e.target.closest('.hidden-ans .name'); if (n) n.parentElement.classList.remove('hidden-ans'); });
    draw();
  }

  // ---------- router ----------
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [page, action] = h.split('/');
    subject = Object.hasOwn(subjects, page) ? page : '';
    Q = subject ? subjects[subject].questions.filter(q => q.c !== null) : formulas;
    byId = new Map(Q.map(q => [q.id, q]));
    const mode = subject ? action : h;
    if (mode === 'train' || mode === 'exam') setup(mode);
    else if (h === 'formulas') formulaSection();
    else if (h === 'browse') browse();
    else if (subject) preparation();
    else home();
  }
  window.addEventListener('hashchange', route);
  route();
})();
