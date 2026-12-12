/* ==========================================================
   Arabic Academy — страницы
   Каждая функция App.routes.* возвращает { title, html, mount }.
   ========================================================== */
'use strict';

/* Сохранение результата любого теста (уроки и раздел «Тесты») */
function addResult(entry) {
  state.results.unshift({ ...entry, date: new Date().toISOString() });
  state.results.length = Math.min(state.results.length, 100);
}

/* Мини-тест: вопросы вида [вопрос, [верный, ...неверные], пояснение] */
function miniQuiz(root, items, onDone) {
  let answered = 0, correct = 0;
  const prepared = items.map(([question, options, why]) => ({ question, why, right: options[0], options: shuffle(options) }));
  root.innerHTML = prepared.map((item, q) => `<div class="mini-q" data-q="${q}">
      <p>${q + 1}. ${rich(item.question)}</p>
      <div class="options">${item.options.map((o, i) => `<button type="button" class="option" data-i="${i}">${smart(o)}</button>`).join('')}</div>
    </div>`).join('') + '<div class="mini-result" aria-live="polite"></div>';

  root.onclick = e => {
    const button = e.target.closest('.mini-q .option');
    if (!button) return;
    const block = button.closest('.mini-q');
    const item = prepared[Number(block.dataset.q)];
    const ok = item.options[Number(button.dataset.i)] === item.right;
    $$('.option', block).forEach(b => {
      b.disabled = true;
      if (item.options[Number(b.dataset.i)] === item.right) b.classList.add('right');
    });
    if (!ok) button.classList.add('wrong');
    Sound.play(ok ? 'correct' : 'wrong');
    block.insertAdjacentHTML('beforeend', `<div class="feedback${ok ? '' : ' bad'}"><p class="fb-title">${ok ? 'Верно' : 'Неверно'}</p><p>${rich(item.why)}</p></div>`);
    answered++;
    if (ok) { correct++; activity('correct', 1); }
    if (answered === prepared.length) {
      const box = $('.mini-result', root);
      box.innerHTML = onDone(correct, prepared.length);
      animateIn(box);
      box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };
}

/* ================= ГЛАВНАЯ ================= */
const SECTIONS = [
  { href: '#/alphabet', glyph: 'أ', title: 'Алфавит', text: () => '28 букв: произношение, примеры и формы написания' },
  { href: '#/dictionary', glyph: 'ك', title: 'Словарь', text: () => `${WORDS.length} слов в ${CATEGORIES.length} темах с примерами` },
  { href: '#/lessons', glyph: 'د', title: 'Уроки', text: () => `${LEVELS.length} уровня и ${LESSONS.length} уроков по порядку` },
  { href: '#/grammar', glyph: 'ن', title: 'Грамматика', text: () => `${GRAMMAR.length} тем простым языком с таблицами` },
  { href: '#/tests', glyph: '؟', title: 'Тесты', text: () => 'Пять видов заданий и большой экзамен' },
  { href: '#/flashcards', glyph: 'ب', title: 'Карточки', text: () => 'Запоминание и повторение изученных слов' },
  { href: '#/favorites', glyph: 'ق', title: 'Избранное', text: () => 'Слова, к которым вы хотите вернуться' },
  { href: '#/word', glyph: 'ي', title: 'Слово дня', text: () => 'Одно новое слово каждый день' }
];

function mihrabArt() {
  return `<div class="mihrab">
    <svg viewBox="0 0 400 480" aria-hidden="true">
      <path d="M8 476V212C8 104 104 70 200 4c96 66 192 100 192 208v264z" fill="#0e4b3d" stroke="#c6a45c" stroke-width="2.5"/>
      <path d="M24 462V216C24 121 111 87 200 27c89 60 176 94 176 189v246z" fill="none" stroke="#c6a45c" stroke-width="1" opacity=".75"/>
      <path d="M36 450V219C36 134 117 100 200 45c83 55 164 89 164 174v231z" fill="none" stroke="#c6a45c" stroke-width="1" stroke-dasharray="2 6" opacity=".8"/>
      <use href="#i-star" x="175" y="62" width="50" height="50" fill="#c6a45c"/>
      <g fill="#c6a45c" opacity=".75">
        <use href="#i-star" x="56" y="420" width="22" height="22"/><use href="#i-star" x="123" y="420" width="22" height="22"/>
        <use href="#i-star" x="189" y="420" width="22" height="22"/><use href="#i-star" x="255" y="420" width="22" height="22"/>
        <use href="#i-star" x="322" y="420" width="22" height="22"/>
      </g>
    </svg>
    <div class="mihrab-text">
      <p class="mihrab-main" lang="ar" dir="rtl">أَهْلًا<br>وَسَهْلًا</p>
      <p class="mihrab-sub" lang="ar" dir="rtl">اللُّغَةُ الْعَرَبِيَّةُ</p>
      <p class="mihrab-ru">ahlan wa-sahlan — добро пожаловать</p>
    </div>
  </div>`;
}

function dailyTasksHtml() {
  return `<ul class="tasks">${dailyTasks().map(t => `<li class="${t.done ? 'done' : ''}">
      <span class="task-mark">${icon('check')}</span>
      <div><a href="${t.link}">${esc(t.text)}</a> <span class="muted">${t.done ? t.goal : t.value}/${t.goal}</span>${bar(t.done ? 100 : Math.round(t.value / t.goal * 100), t.text)}</div>
      <span class="task-reward">+${t.coins} мон.</span></li>`).join('')}</ul>`;
}

function wordOfDayCard() {
  return wordCard(wordOfDay(), 'wod');
}

App.routes.home = () => {
  const next = nextLesson();
  const done = LESSONS.filter(l => state.lessons[l.id]).length;
  const info = rankInfo();
  const overall = overallProgress();
  const streak = currentStreak();
  return {
    title: 'Главная',
    html: `
    <section class="hero">
      <div class="hero-in">
        <div>
          <h1>Добро пожаловать в мир арабского языка</h1>
          <p class="hero-lead">Arabic Academy ведёт от первой буквы до связной речи: уроки по уровням, живой словарь, понятная грамматика и тесты, в которых знания приходится применять.</p>
          <div class="btn-row">
            <a class="btn btn-gold" href="${next ? `#/lesson/${next.id}` : '#/tests/'}">${done ? (next ? 'Продолжить обучение' : 'Проверить знания') : 'Начать обучение'}</a>
            <a class="btn btn-line" href="#/alphabet">Выучить алфавит</a>
          </div>
          <ul class="hero-facts">
            <li><b data-count="${LESSONS.length}">0</b><span>уроков</span></li>
            <li><b data-count="${WORD_INDEX.size}">0</b><span>слов</span></li>
            <li><b data-count="5">0</b><span>видов тестов</span></li>
            <li><b data-count="${ALPHABET.length}">0</b><span>букв</span></li>
          </ul>
        </div>
        ${mihrabArt()}
      </div>
    </section>

    <div class="wrap" style="padding-top:0">
      <section class="card dash" aria-label="Ваш прогресс">
        ${ring(overall, 'Общий прогресс')}
        <div>
          <h2>${esc(state.name)}, ваш уровень — «${info.rank.title}»</h2>
          ${bar(info.pct, 'Прогресс до следующего уровня')}
          <p class="muted" style="margin:0">${state.xp} XP${info.next ? ` · до уровня «${info.next.title}» ещё ${info.next.xp - state.xp} XP` : ' · максимальный уровень'}<br>
          Уроки: ${done} из ${LESSONS.length}. Серия: ${streak} ${plural(streak, 'день', 'дня', 'дней')}.</p>
        </div>
        <div class="dash-side">
          ${next ? `<a class="btn" href="#/lesson/${next.id}">Урок ${next.id.replace('-', '.')}</a>` : '<a class="btn" href="#/lessons">Повторить уроки</a>'}
          <a class="btn btn-line" href="#/progress">Мой прогресс</a>
        </div>
      </section>

      <h2 class="section-title">Разделы обучения</h2>
      <div class="sections">
        ${SECTIONS.map(s => `<a class="card section-card" href="${s.href}">
          <span class="niche" lang="ar" aria-hidden="true">${s.glyph}</span>
          <div><h3>${s.title}</h3><p>${s.text()}</p></div></a>`).join('')}
      </div>

      <div class="grid grid-2" style="margin-top:34px">
        <section><h2>Слово дня</h2>${wordOfDayCard()}</section>
        <section><h2>Задания на сегодня</h2><div class="card">${dailyTasksHtml()}</div></section>
      </div>
    </div>`
  };
};

/* ================= АЛФАВИТ ================= */
function letterForms(letter) {
  const joins = !NON_CONNECTORS.includes(letter);
  return [
    ['Отдельная', letter],
    ['В начале', joins ? `${letter}ـ` : letter],
    ['В середине', joins ? `ـ${letter}ـ` : `ـ${letter}`],
    ['В конце', `ـ${letter}`]
  ];
}

function showLetter(index) {
  const i = (index + ALPHABET.length) % ALPHABET.length;
  const l = ALPHABET[i];
  const joins = !NON_CONNECTORS.includes(l.letter);
  ensureDaily();
  const firstToday = !state.daily.lettersToday[l.letter];
  state.daily.lettersToday[l.letter] = true;

  openModal(`<div class="letter-view">
    <div class="letter-big" lang="ar">${l.letter}</div>
    <h2>${esc(l.name)} ${ar(l.nameAr)}</h2>
    <p><span class="tag">Транскрипция: ${esc(l.tr)}</span></p>
    <p>${rich(l.sound)}</p>
    <div class="btn-row" style="justify-content:center">
      <button type="button" class="btn btn-sm" data-action="speak" data-text="${esc(l.nameAr)}">${icon('sound')} Название буквы</button>
      <button type="button" class="btn btn-sm btn-line" data-action="speak" data-text="${esc(l.ex)}">${icon('sound')} Пример</button>
    </div>
    <div class="forms">${letterForms(l.letter).map(([label, form]) => `<div class="form"><span lang="ar">${form}</span><small>${label}</small></div>`).join('')}</div>
    ${joins ? '' : '<p class="muted">Эта буква не соединяется со следующей, поэтому начальная форма совпадает с отдельной, а срединная — с конечной.</p>'}
    <div class="letter-example">
      <div><b>${esc(l.exRu)}</b><br><i class="tr">${esc(l.exTr)}</i></div>
      <span class="ar-word" lang="ar" dir="rtl">${l.ex}</span>
    </div>
    <button type="button" class="btn btn-gold" style="margin-top:16px" data-action="letter-learned" data-i="${i}" aria-pressed="${!!state.letters[l.letter]}">${state.letters[l.letter] ? 'Буква выучена ✓' : 'Отметить как выученную'}</button>
    <div class="dialog-nav">
      <button type="button" class="btn btn-sm btn-line" data-action="letter" data-i="${i - 1}">Предыдущая</button>
      <button type="button" class="btn btn-sm btn-line" data-action="letter" data-i="${i + 1}">Следующая</button>
    </div>
  </div>`);

  if (firstToday) activity('letters', 1); else save();
}

function updateLetterGrid() {
  $$('.letter-tile').forEach(tile => tile.classList.toggle('seen', !!state.letters[ALPHABET[Number(tile.dataset.i)].letter]));
  const counter = $('#letters-done');
  if (counter) {
    const n = Object.keys(state.letters).length;
    counter.textContent = `Выучено ${n} из ${ALPHABET.length}`;
    $('#letters-bar .bar > i').style.width = `${Math.round(n / ALPHABET.length * 100)}%`;
  }
}

Object.assign(App.actions, {
  'letter': el => showLetter(Number(el.dataset.i)),
  'letter-learned': el => {
    const letter = ALPHABET[Number(el.dataset.i)].letter;
    if (state.letters[letter]) delete state.letters[letter];
    else { state.letters[letter] = true; Sound.play('correct'); }
    el.textContent = state.letters[letter] ? 'Буква выучена ✓' : 'Отметить как выученную';
    el.setAttribute('aria-pressed', String(!!state.letters[letter]));
    activity(null);
    updateLetterGrid();
  }
});

App.routes.alphabet = ([param]) => {
  const n = Object.keys(state.letters).length;
  return {
    title: 'Алфавит',
    html: `<div class="wrap">
      ${pageHead('Арабский алфавит', 'В арабском 28 букв, и читаются они справа налево. Нажмите на букву, чтобы услышать её, увидеть пример и все формы написания.', 'الْأَبْجَدِيَّة')}
      <div class="toolbar">
        <b id="letters-done">Выучено ${n} из ${ALPHABET.length}</b>
        <div id="letters-bar" style="flex:1 1 200px">${bar(Math.round(n / ALPHABET.length * 100), 'Выученные буквы')}</div>
        <a class="btn btn-sm" href="#/test/alphabet">Проверить: узнай букву</a>
      </div>
      <div class="letters">
        ${ALPHABET.map((l, i) => `<button type="button" class="letter-tile${state.letters[l.letter] ? ' seen' : ''}" data-action="letter" data-i="${i}" aria-label="Буква ${esc(l.name)}">
          <span class="glyph" lang="ar">${l.letter}</span><small>${esc(l.name)}<br><i class="tr">${esc(l.tr)}</i></small></button>`).join('')}
      </div>
    </div>`,
    mount: () => {
      const i = Number(param);
      if (param !== undefined && Number.isInteger(i) && ALPHABET[i]) showLetter(i);
    }
  };
};

/* ================= СЛОВАРЬ ================= */
const dictFilter = { cat: 'all', q: '' };

function filteredWords() {
  const q = normalize(dictFilter.q.trim());
  return WORDS.filter(w => (dictFilter.cat === 'all' || w.cat === dictFilter.cat) &&
    (!q || [w.ar, w.tr, w.ru, w.exRu].some(f => normalize(f).includes(q))));
}

function drawWords() {
  const list = filteredWords();
  const category = CATEGORIES.find(c => c.id === dictFilter.cat);
  $('#dict-count').innerHTML = `${list.length} ${plural(list.length, 'слово', 'слова', 'слов')}${category ? ` в теме «${category.title}» ${ar(category.ar, 'ar-inline')}` : ''}`;
  $('#dict-grid').innerHTML = list.length
    ? list.map(w => wordCard(w)).join('')
    : emptyState('لَا شَيْء', 'По этому запросу ничего нет. Измените запрос или выберите «Все темы».');
}

App.routes.dictionary = () => ({
  title: 'Словарь',
  html: `<div class="wrap">
    ${pageHead('Словарь', 'Слушайте слова, читайте примеры, отмечайте выученное галочкой, а нужное — сердечком.', 'الْمُعْجَم')}
    <div class="toolbar">
      <input type="search" class="input" id="dict-search" placeholder="Поиск: по-русски, по-арабски или в транскрипции" aria-label="Поиск по словарю" value="${esc(dictFilter.q)}">
      <a class="btn btn-sm btn-line" href="#/favorites">${icon('heart')} Избранное</a>
      <a class="btn btn-sm btn-line" href="#/flashcards">Карточки</a>
      <button type="button" class="btn btn-sm" data-action="dict-test">Тест по теме</button>
    </div>
    <div class="chips" role="group" aria-label="Темы">
      <button type="button" class="chip" data-action="dict-cat" data-cat="all" aria-pressed="${dictFilter.cat === 'all'}">Все темы</button>
      ${CATEGORIES.map(c => `<button type="button" class="chip" data-action="dict-cat" data-cat="${c.id}" aria-pressed="${dictFilter.cat === c.id}">${c.title}</button>`).join('')}
    </div>
    <p class="muted" id="dict-count"></p>
    <div class="grid grid-3" id="dict-grid"></div>
  </div>`,
  mount: () => {
    drawWords();
    $('#dict-search').addEventListener('input', e => { dictFilter.q = e.target.value; drawWords(); });
  }
});

Object.assign(App.actions, {
  'dict-cat': el => {
    dictFilter.cat = el.dataset.cat;
    $$('[data-action="dict-cat"]').forEach(c => c.setAttribute('aria-pressed', String(c === el)));
    drawWords();
  },
  'dict-test': () => {
    App.testPreset = { pool: dictFilter.cat };
    location.hash = '#/test/translate';
  }
});

App.routes.favorites = () => {
  const words = favoriteWords();
  return {
    title: 'Избранное',
    html: `<div class="wrap">
      ${pageHead('Избранные слова', 'Ваш личный список. Нажмите на сердечко ещё раз, чтобы убрать слово.', 'الْمُفَضَّلَة')}
      ${words.length ? `<div class="btn-row" style="margin-bottom:20px">
          <a class="btn" href="#/flashcards/favorites">Учить карточками</a>
          <button type="button" class="btn btn-line" data-action="fav-test"${words.length < 4 ? ' disabled' : ''}>Тест по избранному</button>
          ${words.length < 4 ? '<span class="muted">Для теста нужно минимум 4 слова.</span>' : ''}
        </div>
        <div class="grid grid-3">${words.map(w => wordCard(w)).join('')}</div>`
      : emptyState('الْمُفَضَّلَة', 'Здесь пока пусто. Нажмите на сердечко у любого слова в словаре.', '<a class="btn" href="#/dictionary">Открыть словарь</a>')}
    </div>`
  };
};
App.actions['fav-test'] = () => {
  App.testPreset = { pool: 'favorites' };
  location.hash = '#/test/translate';
};

App.routes.word = () => {
  const today = dayKey();
  const word = wordOfDay(today);
  const history = [1, 2, 3, 4, 5, 6].map(n => {
    const key = addDays(today, -n);
    return { key, word: wordOfDay(key) };
  });
  const fmt = key => new Date(`${key}T12:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  return {
    title: 'Слово дня',
    html: `<div class="wrap">
      ${pageHead('Слово дня', 'Прочитайте слово вслух три раза и придумайте с ним своё предложение.', 'كَلِمَةُ الْيَوْم')}
      <div class="grid grid-2">
        <div>${wordCard(word, 'wod')}</div>
        <section class="card"><h3>Предыдущие дни</h3>
          <ul class="row-list">${history.map(h => `<li><div class="row-info"><p><b>${rich(h.word.ru)}</b></p><p class="muted">${fmt(h.key)}</p></div>
            <span class="ar-word" lang="ar" dir="rtl">${h.word.ar}</span>${speakButton(h.word.ar)}</li>`).join('')}</ul>
        </section>
      </div>
    </div>`
  };
};

/* ================= УРОКИ ================= */
App.routes.lessons = () => {
  const next = nextLesson();
  return {
    title: 'Уроки',
    html: `<div class="wrap">
      ${pageHead('Уроки', 'Уроки открываются по порядку: пройдите мини-тест хотя бы на 70 %, чтобы открыть следующий.', 'الدُّرُوس')}
      ${state.demo ? '<p class="tag">Включён демо-режим: открыты все уроки</p>' : ''}
      ${LEVELS.map(level => {
        const lessons = LESSONS.filter(l => l.id.startsWith(level.n + '-'));
        const done = lessons.filter(l => state.lessons[l.id]).length;
        return `<section class="level">
          <div class="level-head"><h2>Уровень ${level.n}. ${level.title}</h2><span class="muted">${level.ru} · ${done} из ${lessons.length}</span>${ar(level.ar)}</div>
          <p class="muted">${rich(level.desc)} За урок: ${level.xp} XP.</p>
          ${bar(Math.round(done / lessons.length * 100), `Уровень ${level.n}`)}
          <ol class="path">${lessons.map(l => {
            const index = LESSONS.indexOf(l);
            const passed = state.lessons[l.id];
            const open = lessonUnlocked(index);
            const cls = passed ? 'done' : (next && next.id === l.id ? 'next' : (open ? '' : 'locked'));
            const inner = `<span class="star-num"><svg aria-hidden="true"><use href="#i-star"/></svg><b>${open ? l.id.split('-')[1] : icon('lock')}</b></span>
              <h3>${rich(l.title)}</h3>${ar(l.ar)}
              <span class="tag">${passed ? `Пройден: ${passed.best} %` : (open ? 'Доступен' : 'Закрыт')}</span>`;
            return `<li>${open ? `<a class="card step-card ${cls}" href="#/lesson/${l.id}">${inner}</a>` : `<div class="card step-card ${cls}" title="Сначала пройдите предыдущий урок">${inner}</div>`}</li>`;
          }).join('')}</ol>
        </section>`;
      }).join('')}
    </div>`
  };
};

const LESSON_TABS = ['Теория', 'Слова', 'Примеры', 'Грамматика', 'Упражнения', 'Мини-тест'];
const lessonUI = { id: null, tab: 0 };

App.routes.lesson = ([id]) => {
  const index = LESSONS.findIndex(l => l.id === id);
  if (index < 0) return App.routes.notfound();
  const lesson = LESSONS[index];
  if (!lessonUnlocked(index)) {
    const prev = LESSONS[index - 1];
    return {
      title: 'Урок закрыт',
      html: `<div class="wrap"><div class="card locked-box">${icon('lock')}<h2>Этот урок пока закрыт</h2>
        <p>Сначала пройдите мини-тест урока ${prev.id.replace('-', '.')} «${rich(prev.title)}».</p>
        <a class="btn" href="#/lessons">К списку уроков</a></div></div>`
    };
  }
  if (lessonUI.id !== id) Object.assign(lessonUI, { id, tab: 0 });
  const level = LEVELS[Number(id.split('-')[0]) - 1];
  return {
    title: lesson.title,
    html: `<div class="wrap">
      <p><a href="#/lessons">Все уроки</a> <span class="muted">/ ${level.title}</span></p>
      ${pageHead(`Урок ${id.replace('-', '.')}. ${rich(lesson.title)}`, state.lessons[id] ? `Пройден, лучший результат ${state.lessons[id].best} %` : `За прохождение: ${level.xp} XP и 5 монет`, lesson.ar)}
      <div class="tabs" role="tablist">${LESSON_TABS.map((t, i) => `<button type="button" role="tab" class="tab" data-action="lesson-tab" data-tab="${i}">${t}${i === 5 && state.lessons[id] ? ' <span class="tab-ok">✓</span>' : ''}</button>`).join('')}</div>
      <div id="panel" class="panel" role="tabpanel"></div>
    </div>`,
    mount: () => drawLessonPanel(lesson)
  };
};

App.actions['lesson-tab'] = el => {
  lessonUI.tab = Number(el.dataset.tab);
  const lesson = LESSONS.find(l => l.id === lessonUI.id);
  drawLessonPanel(lesson);
  const tabs = $('.tabs');
  if (tabs.getBoundingClientRect().top < 0 || el.classList.contains('btn')) tabs.scrollIntoView({ behavior: 'smooth' });
};

function drawLessonPanel(lesson) {
  const tab = lessonUI.tab;
  const panel = $('#panel');
  $$('.tab').forEach((b, i) => b.setAttribute('aria-selected', String(i === tab)));
  const nav = `<div class="panel-nav">
    ${tab > 0 ? `<button type="button" class="btn btn-line" data-action="lesson-tab" data-tab="${tab - 1}">Назад: ${LESSON_TABS[tab - 1]}</button>` : '<span></span>'}
    ${tab < 5 ? `<button type="button" class="btn" data-action="lesson-tab" data-tab="${tab + 1}">Дальше: ${LESSON_TABS[tab + 1]}</button>` : ''}
  </div>`;

  let html = '';
  if (tab === 0) {
    html = `<div class="card prose">${lesson.theory.map(p => `<p>${rich(p)}</p>`).join('')}</div>`;
  } else if (tab === 1) {
    html = `<div class="card"><ul class="row-list">${lesson.words.map(([word, tr, ru]) => `<li>
        <div class="row-info"><p><b>${rich(ru)}</b></p><p><i class="tr">${esc(tr)}</i></p></div>
        <span class="ar-word" lang="ar" dir="rtl">${word}</span>
        <div class="btn-row">${speakButton(word)}${favButton(word)}</div></li>`).join('')}</ul>
      <div class="btn-row" style="margin-top:14px"><a class="btn btn-sm btn-line" href="#/flashcards/lesson-${lesson.id}">Учить эти слова карточками</a></div></div>`;
  } else if (tab === 2) {
    html = `<div class="card"><ul class="row-list">${lesson.examples.map(([sentence, ru, tr]) => `<li class="sentence-row">
        ${speakButton(sentence)}
        <div><p lang="ar" dir="rtl">${sentence}</p>${tr ? `<p class="center" style="text-align:right;margin:0"><i class="tr">${esc(tr)}</i></p>` : ''}<p class="muted" style="margin:0">${rich(ru)}</p></div></li>`).join('')}</ul></div>`;
  } else if (tab === 3) {
    html = `<div class="grid grid-2">${lesson.rules.map(([title, text, example, ru]) => `<article class="card rule">
        <h3>${rich(title)}</h3><p>${rich(text)}</p>
        <div class="rule-ex"><p lang="ar" dir="rtl">${example}</p><p>${rich(ru)}</p></div></article>`).join('')}</div>`;
  } else if (tab === 4) {
    html = '<div id="exercises"></div>';
  } else {
    html = `<div class="card"><h3>Мини-тест: ${lesson.quiz.length} вопросов</h3><p class="muted">Чтобы пройти урок, ответьте верно минимум на ${lessonNeed(lesson.quiz.length)} из ${lesson.quiz.length}.</p><div id="mini"></div></div>`;
  }
  panel.innerHTML = html + nav;
  panel.style.animation = 'none';
  void panel.offsetWidth;
  panel.style.animation = '';

  if (tab === 4) mountExercises($('#exercises'), lesson);
  if (tab === 5) miniQuiz($('#mini'), lesson.quiz, (correct, total) => finishLesson(lesson, correct, total));
}

/* Сколько верных ответов нужно для 70 %: то же правило, что и при подсчёте результата */
const PASS_PCT = 70;
function lessonNeed(total) {
  let need = 0;
  while (need < total && Math.round(need / total * 100) < PASS_PCT) need++;
  return need;
}

function finishLesson(lesson, correct, total) {
  const pct = Math.round(correct / total * 100);
  const passed = pct >= PASS_PCT;
  const index = LESSONS.indexOf(lesson);
  addResult({ type: 'lesson', ref: lesson.id, pct, correct, wrong: total - correct });

  if (!passed) {
    const [arText, ruText] = pick(ENCOURAGE);
    commit();
    return `<div class="feedback bad"><p class="fb-title">${pct} % — урок пока не пройден</p>
      <p>${rich(arText)} — ${ruText}. Загляните в теорию и грамматику, потом повторите тест.</p>
      <div class="btn-row" style="margin-top:10px"><button type="button" class="btn" data-action="lesson-tab" data-tab="5">Пройти ещё раз</button>
      <button type="button" class="btn btn-line" data-action="lesson-tab" data-tab="0">К теории</button></div></div>`;
  }

  const previous = state.lessons[lesson.id];
  const level = LEVELS[Number(lesson.id.split('-')[0]) - 1];
  const xp = previous ? 10 : level.xp;
  const coins = previous ? 0 : 5;
  state.lessons[lesson.id] = { best: Math.max(previous ? previous.best : 0, pct), date: dayKey() };
  addXP(xp);
  addCoins(coins);
  const fresh = lesson.words.filter(([word]) => learnWord(word)).length;
  if (fresh) activity('words', fresh);
  activity('lessons', 1);
  $$('.tab')[5].innerHTML = 'Мини-тест <span class="tab-ok">✓</span>';
  confetti();
  Sound.play('achieve');

  const next = LESSONS[index + 1];
  const [arText, ruText] = pick(PRAISE);
  return `<div class="feedback"><p class="fb-title">${rich(arText)} ${ruText} ${pct} % — урок пройден</p>
    <p>+${xp} XP${coins ? `, +${coins} монет` : ''}${fresh ? `, новых слов в вашем словаре: ${fresh}` : ''}.</p>
    <div class="btn-row" style="margin-top:10px">
      ${next ? `<a class="btn" href="#/lesson/${next.id}">Следующий урок</a>` : '<a class="btn" href="#/progress">Мои достижения</a>'}
      <a class="btn btn-line" href="#/lessons">Все уроки</a>
    </div></div>`;
}

/* Три упражнения урока: пары, пропуски, порядок слов */
function mountExercises(root, lesson) {
  const pairs = sample(lesson.words, 4);
  const left = shuffle(pairs), right = shuffle(pairs);
  const fills = lesson.fill.map(([sentence, ru, options, why]) => ({ sentence, ru, why, right: options[0], options: shuffle(options) }));
  const [text, translation, alts] = lesson.order;

  const blank = html => html.replace('___', '<span class="gap">_____</span>');
  const sentenceHtml = s => /[A-Za-zА-Яа-яЁё]/.test(s)
    ? `<p class="q-statement">${blank(rich(s))}</p>`
    : `<p class="q-statement" lang="ar" dir="rtl">${blank(esc(s))}</p>`;

  root.innerHTML = `
    <section class="card exercise" id="ex-match">
      <h3>1. Соедините слово с переводом</h3>
      <p class="muted">Нажмите на арабское слово, затем на его значение.</p>
      <div class="match">
        <div class="match-col">${left.map(p => `<button type="button" class="option" data-side="ar" data-key="${esc(p[0])}">${ar(p[0])}</button>`).join('')}</div>
        <div class="match-col">${right.map(p => `<button type="button" class="option" data-side="ru" data-key="${esc(p[0])}">${rich(p[2])}</button>`).join('')}</div>
      </div>
      <div class="ex-note" aria-live="polite"></div>
    </section>
    <section class="card exercise" id="ex-fill">
      <h3>2. Заполните пропуски</h3>
      ${fills.map((f, n) => `<div class="mini-q" data-q="${n}">
        <p class="muted">${rich(f.ru)}</p>${sentenceHtml(f.sentence)}
        <div class="options">${f.options.map((o, i) => `<button type="button" class="option" data-i="${i}">${smart(o)}</button>`).join('')}</div>
        <div class="ex-note" aria-live="polite"></div></div>`).join('')}
    </section>
    <section class="card exercise">
      <h3>3. Соберите предложение</h3>
      <p class="muted">${rich(translation)} Нажимайте на слова по порядку, начиная с первого (оно встанет справа).</p>
      <div class="builder" id="ex-builder"></div>
      <div class="btn-row"><button type="button" class="btn" id="ex-check">Проверить</button></div>
      <div class="ex-note" id="ex-order-note" aria-live="polite"></div>
    </section>`;

  const note = (box, ok, html) => { box.innerHTML = `<div class="feedback${ok ? '' : ' bad'}"><p>${html}</p></div>`; };

  /* Пары */
  let selected = null, matched = 0;
  $('#ex-match').onclick = e => {
    const b = e.target.closest('.option');
    if (!b || b.disabled) return;
    if (!selected || selected.dataset.side === b.dataset.side) {
      if (selected) selected.classList.remove('picked');
      selected = b;
      b.classList.add('picked');
      Sound.play('tap');
      return;
    }
    const a = selected;
    selected = null;
    a.classList.remove('picked');
    if (a.dataset.key === b.dataset.key) {
      [a, b].forEach(x => { x.classList.add('right'); x.disabled = true; });
      Sound.play('correct');
      activity('correct', 1);
      if (++matched === pairs.length) note($('#ex-match .ex-note'), true, 'Все пары найдены.');
    } else {
      [a, b].forEach(x => x.classList.add('wrong'));
      Sound.play('wrong');
      setTimeout(() => [a, b].forEach(x => x.classList.remove('wrong')), 600);
    }
  };

  /* Пропуски: после ошибки можно попробовать ещё раз */
  $('#ex-fill').onclick = e => {
    const b = e.target.closest('.option');
    if (!b || b.disabled) return;
    const block = b.closest('.mini-q');
    const item = fills[Number(block.dataset.q)];
    const box = $('.ex-note', block);
    if (item.options[Number(b.dataset.i)] === item.right) {
      b.classList.add('right');
      $$('.option', block).forEach(x => { x.disabled = true; });
      const gap = $('.gap', block);
      gap.textContent = item.right;
      Sound.play('correct');
      activity('correct', 1);
      note(box, true, rich(item.why));
    } else {
      b.classList.add('wrong');
      b.disabled = true;
      Sound.play('wrong');
      note(box, false, `${pick(ENCOURAGE)[1]} — выберите другой вариант.`);
    }
  };

  /* Порядок слов */
  const builder = sentenceBuilder($('#ex-builder'), text, alts, () => { $('#ex-order-note').innerHTML = ''; });
  $('#ex-check').onclick = e => {
    const ok = builder.check();
    builder.mark(ok);
    Sound.play(ok ? 'correct' : 'wrong');
    if (ok) {
      builder.lock();
      e.target.disabled = true;
      activity('correct', 1);
      note($('#ex-order-note'), true, `Верно: ${ar(text, 'ar-inline')}`);
    } else {
      note($('#ex-order-note'), false, 'Порядок пока неверный. Нажмите на слово в ответе, чтобы вернуть его, и попробуйте снова.');
    }
  };
}

/* ================= ГРАММАТИКА ================= */
App.routes.grammar = ([id]) => {
  if (id) return grammarTopic(id);
  const done = Object.keys(state.grammar).length;
  const marks = { pronouns: 'هـ', gender: 'ة', number: 'ج', article: 'ال', demonstratives: 'ذ', nominal: 'م', verbs: 'ف', past: 'ض', present: 'ي', questions: '؟' };
  return {
    title: 'Грамматика',
    html: `<div class="wrap">
      ${pageHead('Грамматика', `Короткие объяснения на русском, таблицы и примеры. Изучено тем: ${done} из ${GRAMMAR.length}.`, 'الْقَوَاعِد')}
      <div class="grid grid-3">${GRAMMAR.map(g => `<a class="card topic${state.grammar[g.id] ? ' studied' : ''}" href="#/grammar/${g.id}">
        <span class="niche" aria-hidden="true">${state.grammar[g.id] ? '✓' : marks[g.id]}</span>
        <div><h3>${rich(g.title)}</h3><p>${rich(g.summary)}</p>${ar(g.ar)}</div></a>`).join('')}</div>
    </div>`
  };
};

function tableHtml(rows) {
  const [head, ...body] = rows;
  const cell = value => ARABIC_CHAR.test(value) && !/[A-Za-zА-Яа-яЁё]/.test(value)
    ? `<td lang="ar" dir="rtl">${esc(value)}</td>`
    : `<td>${rich(value)}</td>`;
  return `<div class="table-wrap"><table><thead><tr>${head.map(h => `<th>${rich(h)}</th>`).join('')}</tr></thead>
    <tbody>${body.map(r => `<tr>${r.map(cell).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function grammarTopic(id) {
  const index = GRAMMAR.findIndex(g => g.id === id);
  if (index < 0) return App.routes.notfound();
  const g = GRAMMAR[index];
  const prev = GRAMMAR[index - 1], next = GRAMMAR[index + 1];
  return {
    title: g.title,
    html: `<div class="wrap">
      <p><a href="#/grammar">Все темы</a></p>
      ${pageHead(rich(g.title), rich(g.summary), g.ar)}
      ${g.blocks.map(b => `<section class="card" style="margin-bottom:16px">
        ${b.h ? `<h3>${rich(b.h)}</h3>` : (b.examples ? '<h3>Примеры</h3>' : '')}
        ${b.p ? `<p>${rich(b.p)}</p>` : ''}
        ${b.table ? tableHtml(b.table) : ''}
        ${b.examples ? `<ul class="row-list">${b.examples.map(([sentence, ru]) => `<li class="sentence-row">${speakButton(sentence)}
          <div><p lang="ar" dir="rtl">${sentence}</p><p class="muted" style="margin:0">${rich(ru)}</p></div></li>`).join('')}</ul>` : ''}
      </section>`).join('')}
      <div class="tip">${icon('star')}<p>${rich(g.tip)}</p></div>
      <section class="card"><h3>Проверьте себя</h3><p class="muted">Ответьте верно хотя бы на 2 вопроса из 3, и тема будет отмечена как изученная.</p><div id="mini"></div></section>
      <div class="panel-nav">
        ${prev ? `<a class="btn btn-line" href="#/grammar/${prev.id}">${rich(prev.title)}</a>` : '<span></span>'}
        ${next ? `<a class="btn btn-line" href="#/grammar/${next.id}">${rich(next.title)}</a>` : '<a class="btn" href="#/tests">К тестам</a>'}
      </div>
    </div>`,
    mount: () => miniQuiz($('#mini'), g.quiz, (correct, total) => {
      const ok = correct >= 2;
      let reward = '';
      if (ok && !state.grammar[g.id]) {
        state.grammar[g.id] = dayKey();
        addXP(15);
        reward = ' +15 XP.';
        activity(null);
      }
      return `<div class="feedback${ok ? '' : ' bad'}"><p class="fb-title">${correct} из ${total}</p>
        <p>${ok ? 'Тема изучена.' + reward : 'Перечитайте объяснение и попробуйте ещё раз.'}</p>
        <div class="btn-row" style="margin-top:8px"><button type="button" class="btn btn-sm btn-line" data-action="reload">Пройти ещё раз</button></div></div>`;
    })
  };
}
App.actions.reload = () => refresh();

/* ================= КАРТОЧКИ (FLASHCARDS) ================= */
const SRS_DAYS = [0, 1, 3, 7, 14, 30];

function dueWords() {
  const today = dayKey();
  return learnedWords()
    .filter(w => !state.srs[w.ar] || state.srs[w.ar].due <= today)
    .sort((a, b) => ((state.srs[a.ar] || {}).due || '').localeCompare((state.srs[b.ar] || {}).due || ''));
}

function deckWords(id) {
  if (id === 'review') return dueWords().slice(0, 20);
  if (id === 'learned') return sample(learnedWords(), 20);
  if (id === 'favorites') return sample(favoriteWords(), 20);
  if (id.startsWith('lesson-')) {
    const lesson = LESSONS.find(l => l.id === id.slice(7));
    return lesson ? shuffle(lesson.words.map(w => WORD_INDEX.get(w[0]))) : [];
  }
  if (CATEGORIES.some(c => c.id === id)) return shuffle(WORDS.filter(w => w.cat === id));
  return sample(WORDS, 15);
}

function reviewCard(word, known) {
  const entry = { box: 0, ...state.srs[word.ar] }; // запоминаем коробку до learnWord
  const isNew = known && learnWord(word.ar);
  entry.box = known ? Math.min(5, entry.box + 1) : 0;
  entry.due = addDays(dayKey(), SRS_DAYS[entry.box]);
  if (state.learned[word.ar]) state.srs[word.ar] = entry;
  state.cardsReviewed++;
  if (isNew) activity('words', 1);
  activity('cards', 1);
}

function runFlashcards(root, cards, deckId) {
  const queue = cards.slice();
  const repeated = new Set();
  let position = 0, known = 0, unknown = 0, flipped = false;

  const draw = () => {
    if (position >= queue.length) {
      root.innerHTML = `<div class="card result"><h2>Колода пройдена</h2>
        <ul class="result-stats"><li><b class="score-ok">${known}</b>знаю</li><li><b class="score-bad">${unknown}</b>на повторение</li></ul>
        <div class="btn-row"><button type="button" class="btn" data-action="reload">Ещё раз</button><a class="btn btn-line" href="#/dictionary">К словарю</a></div></div>`;
      Sound.play('achieve');
      return;
    }
    const w = queue[position];
    flipped = false;
    root.innerHTML = `
      <div class="qbar"><span>${position + 1} / ${queue.length}</span>${bar(Math.round(position / queue.length * 100), 'Пройдено карточек')}</div>
      <div class="flip"><button type="button" class="flip-btn" aria-label="Перевернуть карточку">
        <span class="flip-in">
          <span class="face face-front"><span lang="ar" dir="rtl">${w.ar}</span><small>Нажмите, чтобы увидеть перевод</small></span>
          <span class="face face-back" aria-hidden="true"><span class="word-ru">${rich(w.ru)}</span><i class="tr">${esc(w.tr)}</i>
            ${w.ex ? `<span lang="ar" dir="rtl">${w.ex}</span><span class="muted">${esc(w.exRu)}</span>` : ''}</span>
        </span></button></div>
      <div class="btn-row">
        <button type="button" class="btn btn-no" data-known="0" disabled>Не помню</button>
        ${speakButton(w.ar)}
        <button type="button" class="btn btn-yes" data-known="1" disabled>Знаю</button>
      </div>
      <p class="muted center" style="margin-top:12px">Пробел переворачивает, стрелки ← и → — «не помню» и «знаю».</p>`;
    $('.bar > i', root).style.width = `${Math.round(position / queue.length * 100)}%`;
    $('.flip-btn', root).focus({ preventScroll: true });
  };

  const flip = () => {
    const button = $('.flip-btn', root);
    if (!button) return;
    flipped = !flipped;
    button.classList.toggle('flipped', flipped);
    $('.face-back', button).setAttribute('aria-hidden', String(!flipped));
    $$('[data-known]', root).forEach(b => { b.disabled = false; });
    Sound.play('tap');
  };

  const answer = isKnown => {
    const w = queue[position];
    if (!w) return;
    reviewCard(w, isKnown);
    if (isKnown) known++;
    else {
      unknown++;
      if (!repeated.has(w.ar)) { repeated.add(w.ar); queue.push(w); } // вернуть в конец один раз
    }
    position++;
    draw();
  };

  root.onclick = e => {
    if (e.target.closest('.flip-btn')) flip();
    const b = e.target.closest('[data-known]');
    if (b && !b.disabled) answer(b.dataset.known === '1');
  };
  const onKey = e => {
    if (!$('#modal').hidden) return;
    const ready = $('[data-known]', root);
    if (!ready || ready.disabled) return;
    if (e.key === 'ArrowLeft') answer(false);
    if (e.key === 'ArrowRight') answer(true);
  };
  document.addEventListener('keydown', onKey);
  App.cleanup.push(() => document.removeEventListener('keydown', onKey));
  draw();
}

App.routes.flashcards = ([param]) => {
  const due = dueWords().length;
  const deck = param || (due ? 'review' : 'all');
  const decks = [
    ['review', `Повторение (${due})`], ['all', 'Случайные'], ['learned', `Изученные (${learnedWords().length})`], ['favorites', `Избранное (${favoriteWords().length})`],
    ...CATEGORIES.map(c => [c.id, c.title])
  ];
  if (deck.startsWith('lesson-')) decks.unshift([deck, `Урок ${deck.slice(7).replace('-', '.')}`]);
  return {
    title: 'Карточки',
    html: `<div class="wrap">
      ${pageHead('Карточки для запоминания', 'Вспомните перевод, переверните карточку и честно оцените себя. Слова, которые вы знаете, будут возвращаться всё реже: через 1, 3, 7, 14 и 30 дней.', 'الْبِطَاقَات')}
      <div class="chips">${decks.map(([id, title]) => `<button type="button" class="chip" data-action="deck" data-deck="${id}" aria-pressed="${id === deck}">${title}</button>`).join('')}</div>
      <div class="deck" id="deck"></div>
    </div>`,
    mount: () => {
      const cards = deckWords(deck).filter(Boolean);
      const root = $('#deck');
      if (cards.length) { runFlashcards(root, cards, deck); return; }
      const text = {
        review: learnedWords().length ? 'На сегодня всё повторено. Возвращайтесь завтра или откройте колоду «Изученные».' : 'Повторять пока нечего: сначала выучите несколько слов.',
        learned: 'Вы ещё не отметили ни одного выученного слова.',
        favorites: 'В избранном пока нет слов.'
      }[deck] || 'Такой колоды нет.';
      root.innerHTML = emptyState('الْبِطَاقَات', text, '<button type="button" class="btn" data-action="deck" data-deck="all">Случайные карточки</button>');
    }
  };
};
App.actions.deck = el => {
  const target = `#/flashcards/${el.dataset.deck}`;
  if (location.hash === target) refresh(); else location.hash = target;
};

/* ================= МОЙ ПРОГРЕСС (личный кабинет) ================= */
const TYPE_TITLES = {
  translate: 'Выбери перевод', findword: 'Найди слово', sentence: 'Собери предложение',
  letter: 'Пропущенная буква', truefalse: 'Правда или ложь', exam: 'Большой экзамен', alphabet: 'Узнай букву'
};
const progressUI = { allResults: false };

function resultTitle(r) {
  if (r.type !== 'lesson') return TYPE_TITLES[r.type] || r.type;
  const lesson = LESSONS.find(l => l.id === r.ref);
  return lesson ? `Урок ${r.ref.replace('-', '.')}: ${lesson.title}` : 'Мини-тест урока';
}

App.routes.progress = () => {
  const info = rankInfo();
  const parts = progressParts();
  const words = learnedWords();
  const lessonsDone = LESSONS.filter(l => state.lessons[l.id]);
  const average = state.results.length ? Math.round(state.results.reduce((s, r) => s + r.pct, 0) / state.results.length) : 0;
  const unlocked = ACHIEVEMENTS.filter(a => state.achievements[a.id]).length;
  const results = progressUI.allResults ? state.results : state.results.slice(0, 8);
  const streak = currentStreak();
  const date = iso => new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const stats = [
    [state.xp, 'баллов XP'], [state.coins, 'монет'], [streak, `${plural(streak, 'день', 'дня', 'дней')} подряд (рекорд ${state.bestStreak})`],
    [words.length, 'изученных слов'], [`${lessonsDone.length}/${LESSONS.length}`, 'пройденных уроков'], [state.results.length ? `${average}%` : '—', 'средний результат тестов']
  ];

  return {
    title: 'Мой прогресс',
    html: `<div class="wrap">
      ${pageHead('Мой прогресс', 'Ваш личный кабинет. Всё сохраняется в этом браузере и не пропадает после перезагрузки.', 'تَقَدُّمِي')}

      <section class="card profile">
        <div class="avatar" lang="ar" aria-hidden="true">${state.avatar}</div>
        <div class="profile-main">
          <form class="name-row" id="name-form">
            <input class="input" id="name-input" maxlength="30" value="${esc(state.name)}" aria-label="Имя студента">
            <button class="btn btn-sm" type="submit">Сохранить имя</button>
          </form>
          <p style="margin:0 0 6px"><b>Уровень ${info.number}: ${info.rank.title}</b> ${ar(info.rank.ar, 'ar-inline')}</p>
          ${bar(info.pct, 'До следующего уровня')}
          <p class="muted" style="margin:6px 0 0">${info.next ? `${state.xp} / ${info.next.xp} XP до уровня «${info.next.title}»` : `${state.xp} XP — вы достигли высшего уровня`}</p>
        </div>
      </section>

      <div class="stat-grid">${stats.map(([value, label]) => `<div class="card"><b>${value}</b><span>${label}</span></div>`).join('')}</div>

      <div class="grid grid-2">
        <section class="card"><h2>Общий прогресс</h2>
          <div class="overall">${ring(overallProgress(), 'Общий прогресс')}
            <div class="overall-bars">${parts.map(p => `<div><p><span>${p.label}</span><span class="muted">${p.done} из ${p.total}</span></p>${bar(p.pct, p.label)}</div>`).join('')}</div>
          </div></section>
        <section class="card"><h2>Задания на сегодня</h2>${dailyTasksHtml()}</section>
      </div>

      <h2 class="section-title">Достижения: ${unlocked} из ${ACHIEVEMENTS.length}</h2>
      <div class="ach-grid">${ACHIEVEMENTS.map(a => `<div class="ach ${state.achievements[a.id] ? 'unlocked' : 'locked'}">
        <span class="ach-mark" aria-hidden="true"><svg><use href="#i-star"/></svg><span>${a.mark}</span></span>
        <p><b>${a.title}</b><br><small>${a.desc}${state.achievements[a.id] ? ' · получено' : ''}</small></p></div>`).join('')}</div>

      <h2 class="section-title">Пройденные уроки</h2>
      <div class="card">${lessonsDone.length
        ? `<div class="word-pills">${lessonsDone.map(l => `<a class="pill" href="#/lesson/${l.id}">${l.id.replace('-', '.')} ${rich(l.title)} · ${state.lessons[l.id].best} %</a>`).join('')}</div>`
        : '<p style="margin:0">Пока ни одного. <a href="#/lessons">Начните с первого урока</a>.</p>'}</div>

      <h2 class="section-title">Изученные слова: ${words.length}</h2>
      <div class="card">${words.length
        ? `<div class="word-pills">${words.map(w => `<button type="button" class="pill" data-action="show-word" data-word="${esc(w.ar)}">${ar(w.ar)} <span class="muted">${rich(w.ru)}</span></button>`).join('')}</div>
           <div class="btn-row" style="margin-top:14px"><a class="btn btn-sm" href="#/flashcards/review">Режим повторения (${dueWords().length})</a></div>`
        : '<p style="margin:0">Отмечайте слова галочкой в <a href="#/dictionary">словаре</a> или проходите уроки.</p>'}</div>

      <h2 class="section-title">Результаты тестов</h2>
      <div class="card">${state.results.length
        ? `<div class="table-wrap"><table><thead><tr><th>Тест</th><th>Результат</th><th>Верно</th><th>Когда</th></tr></thead>
           <tbody>${results.map(r => `<tr><td>${rich(resultTitle(r))}</td><td><b class="${r.pct >= 70 ? 'score-ok' : 'score-bad'}">${r.pct} %</b></td><td>${r.correct} из ${r.correct + r.wrong}</td><td>${date(r.date)}</td></tr>`).join('')}</tbody></table></div>
           ${state.results.length > 8 ? `<button type="button" class="btn btn-sm btn-line" data-action="all-results" style="margin-top:12px">${progressUI.allResults ? 'Свернуть' : `Показать все (${state.results.length})`}</button>` : ''}`
        : '<p style="margin:0">Здесь появится история. <a href="#/tests">Пройдите первый тест</a>.</p>'}</div>

      <h2 class="section-title">Эмблема профиля</h2>
      <div class="card"><p class="muted">Эмблемы открываются за монеты, заработанные в тестах.</p>
        <div class="avatars">${AVATARS.map(a => {
          const owned = state.owned.includes(a.id);
          return `<button type="button" class="avatar-opt" data-action="avatar" data-id="${a.id}" aria-pressed="${state.avatar === a.id}">
            <b lang="ar">${a.id}</b>${a.title}<br><small>${owned ? (state.avatar === a.id ? 'выбрана' : 'выбрать') : `${a.price} монет`}</small></button>`;
        }).join('')}</div></div>

      <h2 class="section-title">Настройки</h2>
      <div class="card settings">
        <label class="switch"><input type="checkbox" id="set-sound"${state.sound ? ' checked' : ''}> Звуковые эффекты</label>
        <label class="switch"><input type="checkbox" id="set-demo"${state.demo ? ' checked' : ''}> Демо-режим для показа: открыть все уроки</label>
        <div><button type="button" class="btn btn-sm btn-danger" data-action="reset-ask">Сбросить весь прогресс</button></div>
      </div>
    </div>`,
    mount: () => {
      $('#name-form').addEventListener('submit', e => {
        e.preventDefault();
        state.name = $('#name-input').value.trim() || 'Студент';
        save();
        toast('Имя сохранено', state.name);
        refresh();
      });
      $('#set-sound').addEventListener('change', e => { state.sound = e.target.checked; applySoundIcon(); save(); Sound.play('correct'); });
      $('#set-demo').addEventListener('change', e => { state.demo = e.target.checked; save(); toast(state.demo ? 'Все уроки открыты' : 'Уроки снова открываются по порядку'); });
    }
  };
};

Object.assign(App.actions, {
  'all-results': () => { progressUI.allResults = !progressUI.allResults; refresh(); },
  'avatar': el => {
    const avatar = AVATARS.find(a => a.id === el.dataset.id);
    if (!state.owned.includes(avatar.id)) {
      if (state.coins < avatar.price) {
        toast('Не хватает монет', `Нужно ${avatar.price}, у вас ${state.coins}. Пройдите ещё один тест.`);
        return;
      }
      addCoins(-avatar.price);
      state.owned.push(avatar.id);
      Sound.play('achieve');
    }
    state.avatar = avatar.id;
    commit();
    refresh();
  },
  'reset-ask': () => openModal(`<h2 style="padding-right:48px">Сбросить прогресс?</h2>
    <p>Будут удалены XP, монеты, уроки, слова, результаты и достижения. Отменить это нельзя.</p>
    <div class="btn-row"><button type="button" class="btn btn-danger" data-action="reset-confirm">Удалить прогресс</button>
    <button type="button" class="btn" data-action="close-modal">Оставить</button></div>`),
  'reset-confirm': () => {
    const { theme, sound } = state;
    state = Object.assign(defaultState(), { theme, sound });
    save();
    closeModal();
    refresh();
    toast('Прогресс сброшен', 'Можно начинать заново.');
  }
});

App.routes.notfound = () => ({
  title: 'Страница не найдена',
  html: `<div class="wrap">${emptyState('لَا تُوجَد', 'Такой страницы нет.', '<a class="btn" href="#/home">На главную</a>')}</div>`
});
