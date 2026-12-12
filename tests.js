/* ==========================================================
   Arabic Academy — тесты
   1. Виды тестов и генераторы вопросов
   2. Экран настройки
   3. Прохождение: таймер, ответы, объяснения
   4. Итог: проценты, оценка, награды, разбор ошибок
   ========================================================== */
'use strict';

/* ---------- 1. Виды тестов ---------- */
const TEST_TYPES = {
  translate: { title: 'Выбери правильный перевод', glyph: 'ت', time: 15, timer: true, words: true, desc: 'Видите арабское слово и выбираете один из четырёх переводов.' },
  findword: { title: 'Найди правильное слово', glyph: 'ك', time: 15, timer: true, words: true, desc: 'Видите перевод и находите нужное арабское слово.' },
  sentence: { title: 'Собери предложение', glyph: 'ج', time: 45, timer: false, levels: true, desc: 'Расставьте арабские слова в правильном порядке.' },
  letter: { title: 'Вставь пропущенную букву', glyph: 'ح', time: 25, timer: false, words: true, desc: 'Дополните арабское слово недостающей буквой.' },
  truefalse: { title: 'Правда или ложь', glyph: '؟', time: 15, timer: true, words: true, desc: 'Верно ли указано значение слова или правило грамматики?' },
  exam: { title: 'Большой экзамен', glyph: '۞', time: 30, timer: true, desc: '15 вопросов всех пяти видов вперемешку.' },
  alphabet: { title: 'Узнай букву', glyph: 'أ', time: 12, timer: false, hidden: true, desc: 'Видите букву и называете её.' }
};

const BASE_LETTERS = ALPHABET.map(a => a.letter);
const LOOKALIKES = ['بتثني', 'جحخ', 'دذ', 'رز', 'سش', 'صض', 'طظ', 'عغ', 'فق', 'كل', 'هم', 'وي'];
const HARAKA = /[ً-ٰٟ]/;

function wordPool(id) {
  if (id === 'learned') return learnedWords();
  if (id === 'favorites') return favoriteWords();
  if (id === 'all') return WORDS;
  return WORDS.filter(w => w.cat === id);
}

/* Три неверных варианта: сначала из той же темы, чтобы выбор был не слишком лёгким */
function wrongOptions(word, field, count = 3) {
  const used = new Set([word.ar, word.ru]);
  const result = [];
  const candidates = [...shuffle(WORDS.filter(w => word.cat && w.cat === word.cat)), ...shuffle(WORDS)];
  for (const w of candidates) {
    if (result.length === count) break;
    if (used.has(w.ar) || used.has(w.ru)) continue;
    used.add(w.ar);
    used.add(w.ru);
    result.push(w[field]);
  }
  return result;
}

const wordExplain = w => `<p>${ar(w.ar, 'ar-inline')} (<i class="tr">${esc(w.tr)}</i>) — ${rich(w.ru)}.</p>
  ${w.ex ? `<p class="muted">${ar(w.ex, 'ar-inline')} — ${esc(w.exRu)}</p>` : ''}`;

function choice(type, prompt, right, wrongs, explain, review) {
  const options = shuffle([right, ...wrongs]);
  return { type, mode: 'choice', prompt, options, answer: options.indexOf(right), explain, review };
}

const Generators = {
  translate: words => words.map(w => choice('translate',
    `<p class="q-kind">Выберите перевод слова</p><p class="q-big" lang="ar" dir="rtl">${w.ar}</p>${speakButton(w.ar)}`,
    w.ru, wrongOptions(w, 'ru'), wordExplain(w), { q: w.ar, a: w.ru })),

  findword: words => words.map(w => choice('findword',
    `<p class="q-kind">Какое арабское слово означает</p><p class="q-ru">${rich(w.ru)}</p>`,
    w.ar, wrongOptions(w, 'ar'), wordExplain(w), { q: w.ru, a: w.ar })),

  sentence: sentences => sentences.map(s => ({
    type: 'sentence', mode: 'order', sentence: s.ar, alts: s.alt || [],
    prompt: `<p class="q-kind">Соберите предложение. Первое слово встаёт справа.</p><p class="q-ru">${esc(s.ru)}</p>`,
    explain: `<p class="fb-answer">${ar(s.ar, 'ar-inline')}</p><p>${rich(s.note)}</p>`,
    review: { q: s.ru, a: s.ar }
  })),

  letter: words => words.map(w => {
    const chars = Array.from(w.ar);
    const position = pick(letterPositions(w));
    const letter = chars[position];
    let rest = position + 1;
    while (rest < chars.length && HARAKA.test(chars[rest])) rest++; // огласовки уходят вместе с буквой
    const joint = NON_CONNECTORS.includes(letter) ? '‌' : '';
    const shown = `${chars.slice(0, position).join('')}<span class="gap">ــــ</span>${joint}${chars.slice(rest).join('')}`;
    const similar = shuffle(Array.from(LOOKALIKES.find(g => g.includes(letter)) || '').filter(c => c !== letter)).slice(0, 2);
    const others = sample(BASE_LETTERS.filter(c => c !== letter && !similar.includes(c)), 3 - similar.length);
    const info = ALPHABET[BASE_LETTERS.indexOf(letter)];
    return choice('letter',
      `<p class="q-kind">Какая буква пропущена на месте черты?</p><p class="q-big" lang="ar" dir="rtl">${shown}</p><p class="muted">${rich(w.ru)}</p>`,
      letter, [...similar, ...others],
      `<p>Полное слово: ${ar(w.ar, 'ar-inline')} (<i class="tr">${esc(w.tr)}</i>). Пропущена буква «${esc(info.name)}» ${ar(letter, 'ar-inline')}.</p>`,
      { q: `${w.ru}: пропущенная буква`, a: letter });
  }),

  /* Половина вопросов о правилах, половина о значениях слов */
  truefalse: (words, count) => {
    const rules = sample(TF_STATEMENTS, Math.ceil(count / 2)).map(([text, truth, why]) =>
      tfQuestion(rich(text), truth, `<p>${rich(why)}</p>`, { q: text, a: truth ? 'Правда' : 'Ложь' }));
    const meanings = words.slice(0, count - rules.length).map(w => {
      const truth = Math.random() < 0.5;
      const meaning = truth ? w.ru : wrongOptions(w, 'ru', 1)[0];
      const statement = `Слово ${ar(w.ar, 'ar-inline')} означает «${rich(meaning)}».`;
      return tfQuestion(statement, truth,
        truth ? wordExplain(w) : `<p>Нет. ${ar(w.ar, 'ar-inline')} (<i class="tr">${esc(w.tr)}</i>) означает «${rich(w.ru)}».</p>`,
        { q: `${w.ar} означает «${meaning}»`, a: truth ? 'Правда' : 'Ложь' });
    });
    return shuffle([...rules, ...meanings]);
  },

  alphabet: letters => letters.map(l => choice('alphabet',
    `<p class="q-kind">Как называется эта буква?</p><p class="q-big" lang="ar">${l.letter}</p>`,
    l.name, sample(ALPHABET.filter(x => x !== l), 3).map(x => x.name),
    `<p>${ar(l.letter, 'ar-inline')} — «${esc(l.name)}» (<i class="tr">${esc(l.tr)}</i>). ${rich(l.sound)}</p>`,
    { q: l.letter, a: l.name }))
};

function tfQuestion(statement, truth, explain, review) {
  return {
    type: 'truefalse', mode: 'choice', options: ['Правда', 'Ложь'], answer: truth ? 0 : 1, explain, review,
    prompt: `<p class="q-kind">Правда или ложь?</p><p class="q-statement">${statement}</p>`
  };
}

/* Позиции, из которых можно убрать букву (артикль не трогаем) */
function letterPositions(word) {
  const chars = Array.from(word.ar);
  const skip = word.ar.startsWith('ال') ? 3 : 0;
  return chars.map((c, i) => (i >= skip && BASE_LETTERS.includes(c) ? i : -1)).filter(i => i >= 0);
}
const fitsLetterTest = w => !w.ar.includes(' ') && Array.from(stripHarakat(w.ar)).length >= 3 && letterPositions(w).length > 0;

function sentencePool(level) {
  return SENTENCES.filter(s => level === 'all' || s.level === Number(level));
}

function buildQuestions(type, cfg) {
  const n = cfg.count;
  switch (type) {
    case 'translate':
    case 'findword':
      return Generators[type](sample(wordPool(cfg.pool), n));
    case 'letter':
      return Generators.letter(sample(wordPool(cfg.pool).filter(fitsLetterTest), n));
    case 'truefalse':
      return Generators.truefalse(sample(wordPool(cfg.pool), n), n);
    case 'sentence':
      // порядок случайный, но сложность растёт от начала к концу
      return Generators.sentence(sample(sentencePool(cfg.level), n).sort((a, b) => a.level - b.level));
    case 'alphabet':
      return Generators.alphabet(sample(ALPHABET, n));
    case 'exam':
      return shuffle([
        ...Generators.translate(sample(WORDS, 3)),
        ...Generators.findword(sample(WORDS, 3)),
        ...Generators.sentence(sample(SENTENCES, 3)),
        ...Generators.letter(sample(WORDS.filter(fitsLetterTest), 3)),
        ...Generators.truefalse(sample(WORDS, 3), 3)
      ]);
    default:
      return [];
  }
}

/* ---------- Список тестов ---------- */
const bestResult = type => state.results.filter(r => r.type === type).reduce((best, r) => Math.max(best, r.pct), -1);

App.routes.tests = () => ({
  title: 'Тесты',
  html: `<div class="wrap">
    ${pageHead('Тесты', 'Здесь знания приходится применять. За результат от 70 % вы получаете монеты, за каждый верный ответ — XP.', 'الِاخْتِبَارَات')}
    <div class="grid grid-3">
      ${Object.entries(TEST_TYPES).filter(([, t]) => !t.hidden).map(([id, t]) => {
        const best = bestResult(id);
        return `<article class="card test-card ${id === 'exam' ? 'exam' : ''}">
          <span class="niche" lang="ar" aria-hidden="true">${t.glyph}</span>
          <h3>${t.title}</h3><p>${t.desc}</p>
          <span class="test-best">${best < 0 ? 'Ещё не пройден' : `Лучший результат: ${best} %`}</span>
          <a class="btn ${id === 'exam' ? 'btn-gold' : ''}" href="#/test/${id}">${id === 'exam' ? 'Сдать экзамен' : 'Начать тест'}</a></article>`;
      }).join('')}
    </div>
  </div>`
});

/* ---------- 2. Настройка ---------- */
const testConfig = {};
let run = null;

function configFor(type) {
  if (!testConfig[type]) testConfig[type] = { pool: 'all', level: 'all', count: type === 'exam' ? 15 : 10, timer: TEST_TYPES[type].timer };
  return testConfig[type];
}

App.routes.test = ([type]) => {
  const info = TEST_TYPES[type];
  if (!info) return App.routes.notfound();
  const cfg = configFor(type);
  if (App.testPreset) { Object.assign(cfg, App.testPreset); App.testPreset = null; }
  return {
    title: info.title,
    html: `<div class="wrap"><div id="quiz-root"></div></div>`,
    mount: () => {
      drawSetup(type);
      App.cleanup.push(stopRun);
      document.addEventListener('keydown', onQuizKey);
      App.cleanup.push(() => document.removeEventListener('keydown', onQuizKey));
    }
  };
};

function drawSetup(type) {
  stopRun();
  const info = TEST_TYPES[type];
  const cfg = configFor(type);
  const chips = (name, items) => `<div class="chips">${items.map(([value, label]) =>
    `<button type="button" class="chip" data-action="test-option" data-name="${name}" data-value="${value}" aria-pressed="${String(cfg[name]) === String(value)}">${label}</button>`).join('')}</div>`;

  let poolField = '';
  if (info.words) {
    const options = [['all', 'Все слова'], ['learned', 'Мои изученные'], ['favorites', 'Избранное'], ...CATEGORIES.map(c => [c.id, c.title])];
    if (wordPool(cfg.pool).length < 4) cfg.pool = 'all';
    poolField = `<label class="field"><span>Какие слова</span><select class="input" id="test-pool">${options.map(([id, label]) => {
      const n = wordPool(id).length;
      return `<option value="${id}"${cfg.pool === id ? ' selected' : ''}${n < 4 ? ' disabled' : ''}>${label} (${n})</option>`;
    }).join('')}</select></label>`;
  }

  $('#quiz-root').innerHTML = `<div class="setup">
    <p><a href="${type === 'alphabet' ? '#/alphabet' : '#/tests'}">${type === 'alphabet' ? 'К алфавиту' : 'Все тесты'}</a></p>
    <div class="card">
      <h1>${info.title}</h1><p class="muted">${info.desc}</p>
      ${poolField}
      ${info.levels ? `<div class="field"><span>Сложность</span>${chips('level', [['all', 'Все уровни'], ['1', 'Лёгкие'], ['2', 'Средние'], ['3', 'Сложные']])}</div>` : ''}
      ${type !== 'exam' ? `<div class="field"><span>Количество вопросов</span>${chips('count', [[5, '5'], [10, '10'], [15, '15']])}</div>` : ''}
      <div class="field"><label class="switch"><input type="checkbox" id="test-timer"${cfg.timer ? ' checked' : ''}>
        С таймером${type === 'exam' ? ' (у каждого вида заданий своё время)' : ` (${info.time} секунд на вопрос)`}</label></div>
      <button type="button" class="btn btn-gold" data-action="test-start" data-type="${type}">Начать</button>
    </div>
  </div>`;

  const select = $('#test-pool');
  if (select) select.addEventListener('change', () => { cfg.pool = select.value; });
  $('#test-timer').addEventListener('change', e => { cfg.timer = e.target.checked; });
}

/* ---------- 3. Прохождение ---------- */
function startTest(type) {
  stopRun();
  const cfg = configFor(type);
  const questions = buildQuestions(type, cfg);
  if (!questions.length) {
    toast('Недостаточно слов', 'Для этого теста выберите другую группу слов.');
    return;
  }
  run = { type, cfg: { ...cfg }, questions, index: 0, correct: 0, wrong: 0, mistakes: [], answered: false, timer: null, builder: null };
  drawQuestion();
}

function stopRun() {
  if (run) clearInterval(run.timer);
  run = null;
}

function drawQuestion() {
  const q = run.questions[run.index];
  const total = run.questions.length;
  run.answered = false;
  run.builder = null;

  const optionHtml = (o, i) => `<button type="button" class="option" data-action="answer" data-i="${i}">
    <span class="key" aria-hidden="true">${i + 1}</span>${smart(o)}</button>`;

  $('#quiz-root').innerHTML = `<div class="quiz">
    <div class="qbar">
      <span>${run.index + 1} / ${total}</span>
      ${bar(Math.round(run.index / total * 100), 'Пройдено вопросов')}
      <span class="score-ok" title="Правильных ответов">✓ <span id="n-ok">${run.correct}</span></span>
      <span class="score-bad" title="Неправильных ответов">✕ <span id="n-bad">${run.wrong}</span></span>
    </div>
    ${run.cfg.timer ? `<div class="timer" role="timer" aria-label="Оставшееся время"><i></i></div>` : ''}
    <div class="card q-card page">
      ${q.prompt}
      ${q.mode === 'order' ? '<div class="builder" id="builder"></div>' : `<div class="options">${q.options.map(optionHtml).join('')}</div>`}
      <div id="feedback" aria-live="polite"></div>
    </div>
    <div class="quiz-foot">
      <button type="button" class="btn btn-line btn-sm" data-action="test-quit">Прервать тест</button>
      <div class="btn-row">
        ${q.mode === 'choice' && q.options.length === 4 ? '<button type="button" class="btn btn-line" data-action="hint">Подсказка 50/50 · 5 монет</button>' : ''}
        ${q.mode === 'order' ? '<button type="button" class="btn" id="check" data-action="check-order" disabled>Проверить</button>' : ''}
        <button type="button" class="btn btn-gold" id="next" data-action="next-question" disabled>${run.index === total - 1 ? 'Показать результат' : 'Дальше'}</button>
      </div>
    </div>
  </div>`;

  $('.qbar .bar > i').style.width = `${Math.round(run.index / total * 100)}%`;
  if (q.mode === 'order') {
    run.builder = sentenceBuilder($('#builder'), q.sentence, q.alts, chosen => { $('#check').disabled = chosen === 0; });
  }
  if (run.cfg.timer) startTimer(TEST_TYPES[q.type].time);
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function startTimer(seconds) {
  const box = $('.timer');
  const fill = $('i', box);
  const start = performance.now();
  clearInterval(run.timer);
  run.timer = setInterval(() => {
    const left = Math.max(0, 1 - (performance.now() - start) / (seconds * 1000));
    fill.style.transform = `scaleX(${left})`;
    box.classList.toggle('low', left < 0.3);
    if (left === 0) timeUp();
  }, 100);
}

function timeUp() {
  const q = run.questions[run.index];
  if (q.mode === 'choice') markOptions(q, null);
  else { run.builder.mark(false); run.builder.lock(); }
  resolve(false, true);
}

function markOptions(q, chosen) {
  $$('.q-card .option').forEach((b, i) => {
    b.disabled = true;
    if (i === q.answer) b.classList.add('right');
    else if (i === chosen) b.classList.add('wrong');
  });
}

/* Общая часть для любого ответа: счёт, звук, объяснение */
function resolve(ok, timedOut = false) {
  const q = run.questions[run.index];
  run.answered = true;
  clearInterval(run.timer);
  const [praiseAr, praiseRu] = pick(PRAISE);

  if (ok) {
    run.correct++;
    Sound.play('correct');
    praise(praiseAr);
    addXP(2);
    activity('correct', 1);
  } else {
    run.wrong++;
    run.mistakes.push(q.review);
    Sound.play('wrong');
    activity(null);
  }
  $('#n-ok').textContent = run.correct;
  $('#n-bad').textContent = run.wrong;

  const title = ok ? `Верно! ${praiseRu}` : (timedOut ? 'Время вышло' : 'Неверно');
  const correctLine = !ok && q.mode === 'choice' ? `<p>Правильный ответ: <b>${smart(q.options[q.answer])}</b></p>` : '';
  $('#feedback').innerHTML = `<div class="feedback${ok ? '' : ' bad'}"><p class="fb-title">${title}</p>${correctLine}${q.explain}</div>`;

  $$('[data-action="hint"], #check').forEach(b => { b.disabled = true; });
  const next = $('#next');
  next.disabled = false;
  next.focus({ preventScroll: true });
  next.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function onQuizKey(e) {
  if (!run || run.answered || !$('#modal').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  const button = $$('.q-card .option')[Number(e.key) - 1];
  if (button && !button.disabled) button.click();
}

/* ---------- 4. Итог ---------- */
function gradeFor(pct) {
  if (pct >= 90) return ['Отлично', 'مُمْتَاز', 'Блестящая работа, материал усвоен.'];
  if (pct >= 75) return ['Хорошо', 'جَيِّد جِدًّا', 'Крепкий результат. Разберите ошибки, и будет отлично.'];
  if (pct >= 60) return ['Удовлетворительно', 'مَقْبُول', 'Основа есть. Повторите слова с ошибками.'];
  return ['Нужно повторить', 'حَاوِلْ مَرَّةً أُخْرَى', 'Ошибки — часть учёбы. Повторите тему и попробуйте снова.'];
}

function finishTest() {
  const { type, correct, wrong, mistakes, questions } = run;
  const pct = Math.round(correct / questions.length * 100);
  const passed = pct >= 70;
  const coins = passed ? 10 + (pct >= 90 ? 5 : 0) + (pct === 100 ? 5 : 0) : 0;
  const bonus = passed ? 20 : 0;
  stopRun();

  addResult({ type, pct, correct, wrong });
  if (passed) {
    state.testsPassed++;
    state.typesDone[type] = true;
    addCoins(coins);
    addXP(bonus);
    Sound.play('achieve');
  }
  if (pct === 100) state.perfect = true;
  if (pct >= 90) confetti();
  activity('tests', 1);

  const [grade, gradeAr, comment] = gradeFor(pct);
  const root = $('#quiz-root');
  root.innerHTML = `<div class="quiz"><div class="card result page">
    <h2>${TEST_TYPES[type].title}</h2>
    ${ring(pct, 'Результат')}
    <p class="result-grade">${grade}</p>
    <p lang="ar" dir="rtl" class="ar-inline">${gradeAr}</p>
    <p class="muted">${comment}${passed ? '' : ' Монеты начисляются от 70 %.'}</p>
    <ul class="result-stats">
      <li><b class="score-ok">${correct}</b>верно</li>
      <li><b class="score-bad">${wrong}</b>неверно</li>
      <li><b>+${coins}</b>монет</li>
      <li><b>+${correct * 2 + bonus}</b>XP</li>
    </ul>
    <div class="btn-row">
      <button type="button" class="btn btn-gold" data-action="test-start" data-type="${type}">Пройти ещё раз</button>
      <a class="btn btn-line" href="#/tests">Другой тест</a>
      <button type="button" class="btn btn-line" data-action="test-setup" data-type="${type}">Изменить настройки</button>
    </div>
    ${mistakes.length ? `<div class="review"><h3>Разбор ошибок</h3><ul class="row-list">${mistakes.map(m =>
      `<li><p>${rich(m.q)}</p><p class="muted">Правильно: <b>${smart(m.a)}</b></p></li>`).join('')}</ul></div>` : ''}
  </div></div>`;
  animateIn(root);
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/* ---------- Кнопки тестов ---------- */
Object.assign(App.actions, {
  'test-option': el => {
    const cfg = configFor(location.hash.split('/')[2]);
    cfg[el.dataset.name] = el.dataset.name === 'count' ? Number(el.dataset.value) : el.dataset.value;
    $$(`[data-action="test-option"][data-name="${el.dataset.name}"]`).forEach(c => c.setAttribute('aria-pressed', String(c === el)));
  },
  'test-start': el => startTest(el.dataset.type),
  'test-setup': el => drawSetup(el.dataset.type),
  'test-quit': () => { if (run) drawSetup(run.type); },
  'answer': el => {
    if (!run || run.answered) return;
    const q = run.questions[run.index];
    const chosen = Number(el.dataset.i);
    markOptions(q, chosen);
    resolve(chosen === q.answer);
  },
  'check-order': () => {
    if (!run || run.answered) return;
    const ok = run.builder.check();
    run.builder.mark(ok);
    run.builder.lock();
    resolve(ok);
  },
  'hint': el => {
    if (!run || run.answered) return;
    if (state.coins < 5) {
      toast('Не хватает монет', 'Подсказка стоит 5 монет. Они начисляются за успешные тесты и задания дня.');
      return;
    }
    const q = run.questions[run.index];
    const buttons = $$('.q-card .option');
    sample(buttons.filter((b, i) => i !== q.answer), 2).forEach(b => { b.disabled = true; b.style.opacity = '.3'; });
    el.disabled = true;
    addCoins(-5);
    commit();
  },
  'next-question': () => {
    if (!run || !run.answered) return;
    run.index++;
    if (run.index >= run.questions.length) finishTest(); else drawQuestion();
  }
});
