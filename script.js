/* ==========================================================
   Arabic Academy — ядро приложения
   Хранилище, звук, речь, игровая система, маршрутизация,
   общие компоненты и поиск. Страницы — в pages.js и tests.js.
   ========================================================== */
'use strict';

const STORE_KEY = 'arabicAcademy.v1';

/* Реестры: страницы, обработчики кнопок и функции очистки при уходе со страницы */
const App = { routes: {}, actions: {}, cleanup: [], current: null };

/* ---------- Мелкие помощники ---------- */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const ARABIC_CHAR = /[؀-ۿ]/;
const ARABIC_RUN = /[؀-ۿ](?:[؀-ۿ‌‍ ]*[؀-ۿ‌‍])?/g;

function esc(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
/* Русский текст с арабскими вставками: каждая вставка изолируется и пишется справа налево */
function rich(text) {
  return esc(text).replace(ARABIC_RUN, '<bdi lang="ar" dir="rtl" class="ar-inline">$&</bdi>');
}
function ar(text, cls = '') {
  return `<span lang="ar" dir="rtl"${cls ? ` class="${cls}"` : ''}>${esc(text)}</span>`;
}
/* Чисто арабская строка отображается RTL целиком, смешанная — как русский текст */
function smart(text) {
  return ARABIC_CHAR.test(text) && !/[A-Za-zА-Яа-яЁё]/.test(text) ? ar(text) : rich(text);
}
function icon(name) {
  return `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
}
function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const sample = (list, n) => shuffle(list).slice(0, n);
const pick = list => list[Math.floor(Math.random() * list.length)];

function dayKey(date = new Date()) {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}
function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}
function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
/* Нормализация для поиска: без огласовок, диакритики транскрипции и различия е/ё */
const stripHarakat = s => s.replace(/[ً-ٰٟـ]/g, '');
function normalize(s) {
  return stripHarakat(String(s).toLowerCase())
    .replace(/ё/g, 'е')
    .replace(/й/g, '\u0001')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\u0001/g, 'й')
    .replace(/[ʿʾ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .normalize('NFC');
}

/* ---------- Хранилище прогресса (localStorage) ---------- */
function defaultState() {
  return {
    name: 'Студент', avatar: 'ا', owned: ['ا'],
    xp: 0, coins: 0,
    theme: null, sound: true, demo: false,
    streak: 0, bestStreak: 0, lastDay: null,
    learned: {}, favorites: {}, letters: {}, lessons: {}, grammar: {}, srs: {},
    results: [], testsPassed: 0, perfect: false, typesDone: {},
    achievements: {}, cardsReviewed: 0,
    daily: { day: null, counts: {}, claimed: {}, lettersToday: {} }
  };
}

function loadState() {
  const base = defaultState();
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY));
    if (raw && typeof raw === 'object') {
      // Берём только поля подходящего типа, чтобы повреждённые данные не ломали сайт
      Object.keys(base).forEach(key => {
        const value = raw[key];
        if (value === undefined || value === null) return;
        const expected = base[key];
        if (expected === null || (typeof value === typeof expected && Array.isArray(value) === Array.isArray(expected))) base[key] = value;
      });
      base.daily = Object.assign(defaultState().daily, base.daily);
    }
  } catch (e) {
    console.warn('Не удалось прочитать сохранённый прогресс:', e.message);
  }
  return base;
}

let state = loadState();
let storageWarned = false;

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (e) {
    if (!storageWarned) {
      storageWarned = true;
      toast('Прогресс не сохраняется', 'Браузер запретил localStorage. Проверьте настройки приватности.');
    }
  }
}

/* ---------- Звуковые эффекты (Web Audio, без файлов) ---------- */
const Sound = {
  ctx: null,
  tone(freq, delay, length, type = 'sine', volume = 0.14) {
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + length + 0.02);
  },
  play(name) {
    if (!state.sound) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = this.ctx || new Ctx();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (name === 'correct') { this.tone(659, 0, 0.18); this.tone(988, 0.09, 0.28); }
      else if (name === 'wrong') { this.tone(220, 0, 0.22, 'triangle'); this.tone(165, 0.12, 0.3, 'triangle'); }
      else if (name === 'achieve') { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.11, 0.42)); }
      else if (name === 'tap') { this.tone(520, 0, 0.08, 'sine', 0.07); }
    } catch (e) { /* звук не критичен */ }
  }
};

/* ---------- Произношение (SpeechSynthesis) ---------- */
const Speech = {
  supported: 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window,
  voices: [],
  warned: false,
  init() {
    if (!this.supported) return;
    const update = () => { this.voices = speechSynthesis.getVoices(); };
    update();
    if (speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', update);
  },
  arabicVoice() {
    if (this.supported && !this.voices.length) this.voices = speechSynthesis.getVoices();
    return this.voices.find(v => /^ar([-_]|$)/i.test(v.lang)) || null;
  },
  speak(text, button) {
    if (!this.supported) {
      toast('Озвучка недоступна', 'Этот браузер не поддерживает SpeechSynthesis.');
      return;
    }
    const voice = this.arabicVoice();
    if (!voice && this.voices.length) {
      toast('Нет арабского голоса', this.warned
        ? 'Откройте сайт в Microsoft Edge или добавьте арабский голос в системе.'
        : 'Откройте сайт в Microsoft Edge (там есть арабские голоса) или добавьте голос «Арабский» в настройках речи системы.');
      this.warned = true;
      return;
    }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice ? voice.lang : 'ar-SA';
    if (voice) u.voice = voice;
    u.rate = 0.82;
    if (button) {
      button.classList.add('speaking');
      u.onend = u.onerror = () => button.classList.remove('speaking');
    }
    speechSynthesis.speak(u);
  }
};

/* ---------- Уведомления и праздничные эффекты ---------- */
function toast(title, text = '') {
  const box = $('#toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `${icon('star')}<p><b>${rich(title)}</b><br>${rich(text)}</p>`;
  box.appendChild(el);
  while (box.children.length > 3) box.firstElementChild.remove();
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 320);
  }, 4200);
}

function confetti() {
  const colors = ['#c6a45c', '#e2c887', '#17695a', '#0e4b3d', '#f1e8d4'];
  for (let i = 0; i < 46; i++) {
    const p = document.createElement('i');
    p.className = 'confetti';
    p.style.left = `${Math.random() * 100}vw`;
    p.style.background = pick(colors);
    p.style.transform = `rotate(${Math.random() * 90}deg)`;
    p.style.animationDuration = `${1.8 + Math.random() * 1.6}s`;
    p.style.animationDelay = `${Math.random() * 0.4}s`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 4200);
  }
}

function praise(text) {
  const el = document.createElement('div');
  el.className = 'praise';
  el.lang = 'ar';
  el.dir = 'rtl';
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

/* ---------- Уровни студента, XP, монеты ---------- */
const RANKS = [
  { xp: 0, title: 'Новичок', ar: 'مُبْتَدِئ' },
  { xp: 150, title: 'Ученик', ar: 'تِلْمِيذ' },
  { xp: 400, title: 'Читатель', ar: 'قَارِئ' },
  { xp: 800, title: 'Искатель знаний', ar: 'طَالِبُ الْعِلْم' },
  { xp: 1400, title: 'Знаток', ar: 'عَارِف' },
  { xp: 2200, title: 'Мастер', ar: 'مَاهِر' },
  { xp: 3200, title: 'Учёный', ar: 'عَالِم' }
];

function rankInfo(xp = state.xp) {
  let index = 0;
  while (index + 1 < RANKS.length && xp >= RANKS[index + 1].xp) index++;
  const rank = RANKS[index];
  const next = RANKS[index + 1] || null;
  const pct = next ? Math.round(((xp - rank.xp) / (next.xp - rank.xp)) * 100) : 100;
  return { number: index + 1, rank, next, pct };
}

function addXP(amount) {
  const before = rankInfo().number;
  state.xp += amount;
  const after = rankInfo();
  if (after.number > before) {
    toast(`Новый уровень: ${after.rank.title}`, `Уровень ${after.number} · ${after.rank.ar}`);
    Sound.play('achieve');
    confetti();
  }
}

function addCoins(amount) {
  state.coins = Math.max(0, state.coins + amount);
}

/* ---------- Серия дней и ежедневные задания ---------- */
function ensureDaily() {
  const today = dayKey();
  if (state.daily.day !== today) state.daily = { day: today, counts: {}, claimed: {}, lettersToday: {} };
}

function currentStreak() {
  const today = dayKey();
  return state.lastDay === today || state.lastDay === addDays(today, -1) ? state.streak : 0;
}

function touchStreak() {
  const today = dayKey();
  if (state.lastDay === today) return;
  state.streak = state.lastDay === addDays(today, -1) ? state.streak + 1 : 1;
  state.lastDay = today;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  if (state.streak > 1) toast(`Серия: ${state.streak} ${plural(state.streak, 'день', 'дня', 'дней')} подряд`, 'Так держать! Заходите и завтра.');
}

/* Три задания на день выбираются по дате: у всех один и тот же набор до полуночи */
function dailyTasks() {
  ensureDaily();
  const day = state.daily.day;
  return DAILY_POOL.slice()
    .sort((a, b) => hashString(day + a.id) - hashString(day + b.id))
    .slice(0, 3)
    .map(task => ({
      ...task,
      value: Math.min(state.daily.counts[task.key] || 0, task.goal),
      done: !!state.daily.claimed[task.id]
    }));
}

/* Любое учебное действие проходит здесь: серия, задания, достижения, сохранение */
function activity(key, amount = 1) {
  ensureDaily();
  touchStreak();
  if (key) state.daily.counts[key] = (state.daily.counts[key] || 0) + amount;
  dailyTasks().forEach(task => {
    if (!task.done && task.value >= task.goal) {
      state.daily.claimed[task.id] = true;
      addCoins(task.coins);
      addXP(task.xp);
      toast('Задание дня выполнено', `${task.text}: +${task.coins} монет, +${task.xp} XP`);
      Sound.play('achieve');
    }
  });
  commit();
}

function checkAchievements() {
  ACHIEVEMENTS.forEach(a => {
    if (!state.achievements[a.id] && a.test(state)) {
      state.achievements[a.id] = dayKey();
      addCoins(10);
      toast('Новое достижение', `${a.title}: +10 монет`);
      Sound.play('achieve');
    }
  });
}

function commit() {
  checkAchievements();
  save();
  updateChips();
}

/* ---------- Материалы преподавателя ----------
   Преподаватель добавляет слова и вопросы на странице #/teacher и скачивает файл custom.js.
   Файл лежит рядом с index.html и подключается здесь до построения словаря.
   В браузере преподавателя действует ещё и черновик (localStorage): он заменяет файл,
   чтобы можно было сразу проверить результат. У учеников черновика нет, они видят только файл. */
const CUSTOM_DRAFT_KEY = 'arabicAcademy.teacherDraft';

const Custom = {
  empty: () => ({ version: 1, words: [], tf: [], sentences: [], quiz: [] }),

  /* Любые данные приводятся к безопасному виду: лишнее отбрасывается, ошибок не бывает */
  clean(raw) {
    const out = Custom.empty();
    if (!raw || typeof raw !== 'object') return out;
    const str = (v, max = 300) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
    const list = v => (Array.isArray(v) ? v : []);
    const wordKey = s => s.split(' ').sort().join('|');

    list(raw.words).forEach(w => {
      if (!w || typeof w !== 'object') return;
      const item = { cat: str(w.cat, 30), ar: str(w.ar, 80), tr: str(w.tr, 80), ru: str(w.ru, 120), ex: str(w.ex), exRu: str(w.exRu) };
      if (CATEGORIES.some(c => c.id === item.cat) && ARABIC_CHAR.test(item.ar) && item.tr && item.ru) out.words.push(item);
    });
    list(raw.tf).forEach(t => {
      if (!t || typeof t !== 'object' || typeof t.truth !== 'boolean') return;
      const item = { text: str(t.text, 400), truth: t.truth, why: str(t.why, 400) };
      if (item.text) out.tf.push(item);
    });
    list(raw.sentences).forEach(s => {
      if (!s || typeof s !== 'object') return;
      const item = { level: [1, 2, 3].includes(Number(s.level)) ? Number(s.level) : 2, ar: str(s.ar, 200), ru: str(s.ru, 200), note: str(s.note, 400), alt: [] };
      if (!ARABIC_CHAR.test(item.ar) || item.ar.split(' ').length < 2 || !item.ru) return;
      list(s.alt).map(a => str(a, 200)).forEach(a => {
        if (a && a !== item.ar && wordKey(a) === wordKey(item.ar) && !item.alt.includes(a)) item.alt.push(a);
      });
      out.sentences.push(item);
    });
    list(raw.quiz).forEach(q => {
      if (!q || typeof q !== 'object') return;
      const options = list(q.options).map(o => str(o, 160));
      const item = { lesson: str(q.lesson, 10), q: str(q.q, 400), options, why: str(q.why, 400) };
      if (LESSONS.some(l => l.id === item.lesson) && item.q && options.length === 4 && options.every(Boolean) && new Set(options).size === 4) out.quiz.push(item);
    });
    return out;
  },

  readDraft() {
    try {
      const raw = JSON.parse(localStorage.getItem(CUSTOM_DRAFT_KEY));
      return raw && typeof raw === 'object' ? raw : null;
    } catch (e) { return null; }
  },
  saveDraft(content) {
    try { localStorage.setItem(CUSTOM_DRAFT_KEY, JSON.stringify(Custom.clean(content))); return true; } catch (e) { return false; }
  },
  clearDraft() {
    try { localStorage.removeItem(CUSTOM_DRAFT_KEY); } catch (e) { /* хранилище недоступно */ }
  },
  /* Рабочая копия для панели: черновик, а если его нет — содержимое custom.js */
  working() {
    const draft = Custom.readDraft();
    return Custom.clean(draft || Custom.published);
  },
  same: (a, b) => JSON.stringify(Custom.clean(a)) === JSON.stringify(Custom.clean(b))
};

/* Добавляет материалы к базовым данным. Повторяющиеся слова пропускаются. */
function applyCustomContent(c) {
  c.words.forEach(w => {
    const key = stripHarakat(w.ar);
    if (WORDS.some(x => stripHarakat(x.ar) === key)) return;
    VOCAB[w.cat].push([w.ar, w.tr, w.ru, w.ex, w.exRu]);
    WORDS.push({ id: `${w.cat}-${VOCAB[w.cat].length - 1}`, cat: w.cat, ar: w.ar, tr: w.tr, ru: w.ru, ex: w.ex, exRu: w.exRu, custom: true });
  });
  c.tf.forEach(t => TF_STATEMENTS.push([t.text, t.truth, t.why]));
  c.sentences.forEach(s => SENTENCES.push({ level: s.level, ar: s.ar, ru: s.ru, alt: s.alt, note: s.note, custom: true }));
  c.quiz.forEach(q => LESSONS.find(l => l.id === q.lesson).quiz.push([q.q, q.options, q.why]));
}

Custom.published = Custom.clean(typeof CUSTOM_CONTENT !== 'undefined' ? CUSTOM_CONTENT : null);
Custom.active = Custom.working();
applyCustomContent(Custom.active);

/* ---------- Слова: общий указатель словаря и уроков ---------- */
const WORD_INDEX = new Map();
WORDS.forEach(w => WORD_INDEX.set(w.ar, w));
LESSONS.forEach(lesson => lesson.words.forEach(([arabic, tr, ru]) => {
  if (!WORD_INDEX.has(arabic)) WORD_INDEX.set(arabic, { id: 'l' + lesson.id + arabic, cat: null, lesson: lesson.id, ar: arabic, tr, ru, ex: '', exRu: '' });
}));

const learnedWords = () => Object.keys(state.learned).map(k => WORD_INDEX.get(k)).filter(Boolean);
const favoriteWords = () => Object.keys(state.favorites).map(k => WORD_INDEX.get(k)).filter(Boolean);

function learnWord(arabic) {
  if (state.learned[arabic] || !WORD_INDEX.has(arabic)) return false;
  state.learned[arabic] = Date.now();
  if (!state.srs[arabic]) state.srs[arabic] = { box: 1, due: addDays(dayKey(), 1) };
  return true;
}

/* ---------- Общий прогресс ---------- */
function progressParts() {
  const count = obj => Object.keys(obj).length;
  const types = ['translate', 'findword', 'sentence', 'letter', 'truefalse'];
  return [
    { label: 'Уроки', done: LESSONS.filter(l => state.lessons[l.id]).length, total: LESSONS.length, weight: 40 },
    { label: 'Слова', done: learnedWords().length, total: WORD_INDEX.size, weight: 25 },
    { label: 'Буквы', done: count(state.letters), total: ALPHABET.length, weight: 15 },
    { label: 'Грамматика', done: count(state.grammar), total: GRAMMAR.length, weight: 10 },
    { label: 'Виды тестов', done: types.filter(t => state.typesDone[t]).length, total: types.length, weight: 10 }
  ].map(p => ({ ...p, pct: Math.min(100, Math.round((p.done / p.total) * 100)) }));
}
function overallProgress() {
  return Math.round(progressParts().reduce((sum, p) => sum + (Math.min(p.done, p.total) / p.total) * p.weight, 0));
}

function lessonUnlocked(index) {
  return state.demo || index === 0 || !!state.lessons[LESSONS[index].id] || !!state.lessons[LESSONS[index - 1].id];
}
function nextLesson() {
  return LESSONS.find((l, i) => !state.lessons[l.id] && lessonUnlocked(i)) || null;
}

function wordOfDay(date = dayKey()) {
  return WORDS[hashString('wod' + date) % WORDS.length];
}

/* ---------- Общие элементы интерфейса ---------- */
function bar(pct, label) {
  return `<div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(label)}"><i data-w="${pct}"></i></div>`;
}
function ring(pct, label) {
  return `<div class="ring" data-p="${pct}" role="img" aria-label="${esc(label)}: ${pct}%">
    <svg viewBox="0 0 120 120"><circle class="ring-bg" cx="60" cy="60" r="50"/><circle class="ring-fg" cx="60" cy="60" r="50"/></svg>
    <b>${pct}%</b></div>`;
}
function speakButton(text) {
  return `<button type="button" class="round-btn" data-action="speak" data-text="${esc(text)}" aria-label="Прослушать" title="Прослушать">${icon('sound')}</button>`;
}
function favButton(word) {
  const on = !!state.favorites[word];
  return `<button type="button" class="round-btn fav" data-action="fav" data-word="${esc(word)}" aria-pressed="${on}" aria-label="В избранное" title="В избранное">${icon('heart')}</button>`;
}
function learnButton(word) {
  const on = !!state.learned[word];
  return `<button type="button" class="round-btn learn" data-action="learn" data-word="${esc(word)}" aria-pressed="${on}" aria-label="Слово выучено" title="Отметить как выученное">${icon('check')}</button>`;
}
function wordCard(word, extraClass = '') {
  const category = CATEGORIES.find(c => c.id === word.cat);
  const tag = category ? category.title : (word.lesson ? `Урок ${word.lesson.replace('-', '.')}` : '');
  return `<article class="card word-card ${extraClass}">
    <p class="word-ar" lang="ar" dir="rtl">${esc(word.ar)}</p>
    <i class="tr">${esc(word.tr)}</i>
    <p class="word-ru">${rich(word.ru)}</p>
    ${word.ex ? `<div class="example"><p lang="ar" dir="rtl">${esc(word.ex)}</p><p class="muted">${esc(word.exRu)}</p></div>` : ''}
    <div class="word-actions"><span class="tag">${esc(tag)}</span>${speakButton(word.ar)}${word.ex ? `<button type="button" class="btn btn-line btn-sm" data-action="speak" data-text="${esc(word.ex)}" title="Прослушать пример">${icon('sound')} Пример</button>` : ''}${favButton(word.ar)}${learnButton(word.ar)}</div>
  </article>`;
}
function emptyState(arabic, text, buttons = '') {
  return `<div class="empty"><p class="empty-ar" lang="ar" dir="rtl">${arabic}</p><p>${text}</p>${buttons}</div>`;
}
function pageHead(title, text, arabic) {
  return `<header class="page-head"><div><h1>${title}</h1><p>${text}</p></div>${arabic ? `<span class="head-ar" lang="ar" dir="rtl">${arabic}</span>` : ''}</header>`;
}

/* ---------- Конструктор предложений (уроки и тесты) ----------
   Возвращает объект { check, lock } и вызывает onChange при перестановке слов. */
function sentenceBuilder(root, text, alts = [], onChange = () => {}) {
  const words = text.split(' ');
  let order = shuffle(words.map((w, i) => i));
  if (words.length > 1 && order.map(i => words[i]).join(' ') === text) order.reverse();
  const chosen = [];
  let locked = false;
  root.innerHTML = `<div class="answer-line" aria-label="Ваш ответ"></div><div class="bank" aria-label="Слова"></div>`;
  const line = $('.answer-line', root);
  const bank = $('.bank', root);

  const draw = () => {
    line.innerHTML = chosen.map(i => `<button type="button" class="tile" data-i="${i}" lang="ar"${locked ? ' disabled' : ''}>${esc(words[i])}</button>`).join('');
    bank.innerHTML = order.map(i => `<button type="button" class="tile${chosen.includes(i) ? ' used' : ''}" data-i="${i}" lang="ar"${locked ? ' disabled' : ''}>${esc(words[i])}</button>`).join('');
  };
  root.onclick = e => {
    const tile = e.target.closest('.tile');
    if (!tile || locked) return;
    const i = Number(tile.dataset.i);
    const at = chosen.indexOf(i);
    if (at >= 0) chosen.splice(at, 1); else chosen.push(i);
    line.classList.remove('wrong');
    Sound.play('tap');
    draw();
    onChange(chosen.length, words.length);
  };
  draw();
  return {
    check() {
      const answer = chosen.map(i => words[i]).join(' ');
      return [text, ...alts].includes(answer);
    },
    mark(ok) {
      line.classList.remove('right', 'wrong');
      void line.offsetWidth; // перезапуск анимации
      line.classList.add(ok ? 'right' : 'wrong');
    },
    lock() { locked = true; draw(); }
  };
}

/* ---------- Модальное окно ---------- */
let modalReturnFocus = null;

function openModal(html, wide = false) {
  const box = $('#modal');
  if (box.hidden) modalReturnFocus = document.activeElement;
  box.innerHTML = `<div class="dialog${wide ? ' wide' : ''}" role="dialog" aria-modal="true">
    <button type="button" class="round-btn dialog-close" data-action="close-modal" aria-label="Закрыть">${icon('close')}</button>${html}</div>`;
  box.hidden = false;
  document.body.style.overflow = 'hidden';
  $('.dialog-close', box).focus();
}
function closeModal() {
  const box = $('#modal');
  if (box.hidden) return;
  box.hidden = true;
  box.innerHTML = '';
  document.body.style.overflow = '';
  if (modalReturnFocus && document.contains(modalReturnFocus)) modalReturnFocus.focus();
}

/* ---------- Поиск по материалам ---------- */
function searchMaterials(query) {
  const q = normalize(query.trim());
  if (!q) return null;
  const has = (...fields) => fields.some(f => normalize(f).includes(q));
  return {
    words: Array.from(WORD_INDEX.values()).filter(w => has(w.ar, w.tr, w.ru, w.exRu)).slice(0, 14),
    letters: ALPHABET.map((l, i) => ({ ...l, i })).filter(l => l.letter === q || has(l.name, l.nameAr)).slice(0, 6),
    lessons: LESSONS.filter(l => has(l.title, l.ar, ...l.theory, ...l.rules.map(r => r[0] + ' ' + r[1]))).slice(0, 8),
    grammar: GRAMMAR.filter(g => has(g.title, g.ar, g.summary, g.tip, ...g.blocks.map(b => `${b.h || ''} ${b.p || ''}`))).slice(0, 8)
  };
}

function renderSearchResults(query) {
  const found = searchMaterials(query);
  if (!found) return '<p class="muted">Введите слово по-русски, по-арабски или в транскрипции. Например: «книга», كتاب или kitab.</p>';
  const group = (title, items) => items.length ? `<h4>${title}</h4><ul class="results">${items.join('')}</ul>` : '';
  const html =
    group('Слова', found.words.map(w => `<li><button type="button" data-action="show-word" data-word="${esc(w.ar)}"><span>${rich(w.ru)} <i class="tr">${esc(w.tr)}</i></span>${ar(w.ar)}</button></li>`)) +
    group('Буквы', found.letters.map(l => `<li><a href="#/alphabet/${l.i}" data-action="close-modal"><span>${esc(l.name)}</span>${ar(l.letter)}</a></li>`)) +
    group('Уроки', found.lessons.map(l => `<li><a href="#/lesson/${l.id}" data-action="close-modal"><span>${l.id.replace('-', '.')} ${esc(l.title)}</span>${ar(l.ar)}</a></li>`)) +
    group('Грамматика', found.grammar.map(g => `<li><a href="#/grammar/${g.id}" data-action="close-modal"><span>${esc(g.title)}</span>${ar(g.ar)}</a></li>`));
  return html || '<p class="muted">Ничего не найдено. Попробуйте другое слово или более короткий запрос.</p>';
}

function openSearch() {
  openModal(`<div class="search-head"><input type="search" class="input" id="global-search" placeholder="Поиск по материалам" aria-label="Поиск по материалам" autocomplete="off"></div>
    <div id="search-results">${renderSearchResults('')}</div>`, true);
  const input = $('#global-search');
  input.focus();
  input.addEventListener('input', () => { $('#search-results').innerHTML = renderSearchResults(input.value); });
}

/* ---------- Шапка: серия, монеты, тема, звук ---------- */
function updateChips() {
  const set = (id, value) => {
    const chip = $(id);
    if (!chip) return;
    const b = $('b', chip);
    if (b.textContent !== String(value)) {
      b.textContent = value;
      chip.classList.remove('bump');
      void chip.offsetWidth;
      chip.classList.add('bump');
    }
  };
  set('#chip-streak', currentStreak());
  set('#chip-coins', state.coins);
  const streak = $('#chip-streak');
  if (streak) streak.classList.toggle('hot', currentStreak() > 0);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const use = $('#btn-theme use');
  if (use) use.setAttribute('href', theme === 'dark' ? '#i-sun' : '#i-moon');
}
function applySoundIcon() {
  const btn = $('#btn-sound');
  if (!btn) return;
  $('use', btn).setAttribute('href', state.sound ? '#i-sound' : '#i-mute');
  btn.setAttribute('aria-pressed', String(state.sound));
}
function closeMenu() {
  $('#nav').classList.remove('open');
  $('#btn-menu').setAttribute('aria-expanded', 'false');
}

/* ---------- Маршрутизация по hash (#/раздел/параметр) ---------- */
const NAV_ALIASES = { lesson: 'lessons', test: 'tests', favorites: 'dictionary', flashcards: 'dictionary', word: 'home' };
let lastPath = null;

function parseHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(p => {
    try { return decodeURIComponent(p); } catch (e) { return p; }
  });
  return { name: parts[0] || 'home', params: parts.slice(1) };
}

/* Плавное заполнение полос, колец и счётчиков после отрисовки */
function animateIn(root) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    $$('.bar > i[data-w]', root).forEach(i => { i.style.width = `${i.dataset.w}%`; });
    $$('.ring[data-p]', root).forEach(r => { $('.ring-fg', r).style.strokeDashoffset = String(314.16 * (1 - Number(r.dataset.p) / 100)); });
  }));
  $$('[data-count]', root).forEach(el => {
    const target = Number(el.dataset.count);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = target; return; }
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / 900);
      el.textContent = Math.round(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function render(keepScroll = false) {
  App.cleanup.splice(0).forEach(fn => fn());
  const { name, params } = parseHash();
  const route = App.routes[name] || App.routes.notfound;
  const view = $('#view');
  const scroll = window.scrollY;
  const result = route(params) || {};
  view.innerHTML = `<div class="page">${result.html || ''}</div>`;
  if (result.mount) result.mount(view.firstElementChild);
  animateIn(view);

  const navName = NAV_ALIASES[name] || name;
  $$('#nav a').forEach(a => {
    if (a.dataset.nav === navName) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  document.title = `${result.title ? result.title + ' · ' : ''}Arabic Academy`;
  App.current = name;
  if (keepScroll) window.scrollTo(0, scroll);
  else window.scrollTo({ top: 0, behavior: 'instant' });
  updateChips();
}

/* Перерисовать текущую страницу, не сдвигая прокрутку */
const refresh = () => render(true);

/* ---------- Общие обработчики кнопок ---------- */
Object.assign(App.actions, {
  'speak': el => Speech.speak(el.dataset.text, el),
  'fav': el => {
    const word = el.dataset.word;
    if (state.favorites[word]) delete state.favorites[word];
    else { state.favorites[word] = Date.now(); toast('Добавлено в избранное', word); }
    $$('[data-action="fav"]').filter(b => b.dataset.word === word).forEach(b => b.setAttribute('aria-pressed', String(!!state.favorites[word])));
    commit();
    if (App.current === 'favorites' && $('#modal').hidden) refresh();
  },
  'learn': el => {
    const word = el.dataset.word;
    const was = !!state.learned[word];
    if (was) { delete state.learned[word]; delete state.srs[word]; commit(); }
    else if (learnWord(word)) { Sound.play('correct'); activity('words', 1); }
    $$('[data-action="learn"]').filter(b => b.dataset.word === word).forEach(b => b.setAttribute('aria-pressed', String(!was)));
  },
  'show-word': el => openModal(wordCard(WORD_INDEX.get(el.dataset.word))),
  'close-modal': () => closeModal(),
  'open-search': () => openSearch(),
  'skip': () => { $('#view').focus(); $('#view').scrollIntoView(); },
  'toggle-theme': () => {
    state.theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(state.theme);
    save();
  },
  'toggle-sound': () => {
    state.sound = !state.sound;
    applySoundIcon();
    save();
    Sound.play('correct');
    toast(state.sound ? 'Звук включён' : 'Звук выключен');
  },
  'toggle-menu': () => {
    const open = $('#nav').classList.toggle('open');
    $('#btn-menu').setAttribute('aria-expanded', String(open));
  }
});

/* ---------- Запуск ---------- */
function init() {
  ensureDaily();
  Speech.init();
  applyTheme(document.documentElement.getAttribute('data-theme') || 'light');
  applySoundIcon();

  const proverb = pick(PROVERBS);
  $('#foot-proverb').textContent = proverb[0];
  $('#foot-proverb-ru').textContent = proverb[1];

  document.addEventListener('click', e => {
    const target = e.target.closest('[data-action]');
    if (target) {
      const action = App.actions[target.dataset.action];
      if (action) action(target, e);
    }
    if (e.target.id === 'modal') closeModal();
    if (e.target.closest('#nav a') || (!e.target.closest('#nav') && !e.target.closest('#btn-menu'))) closeMenu();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeModal(); closeMenu(); return; }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      openSearch();
      return;
    }
    // Фокус не должен уходить за пределы открытого окна
    if (e.key === 'Tab' && !$('#modal').hidden) {
      const items = $$('#modal button:not(:disabled), #modal a[href], #modal input');
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  window.addEventListener('hashchange', () => { closeModal(); render(); });
  // Если сайт открыт в двух вкладках, берём свежий прогресс
  window.addEventListener('storage', e => { if (e.key === STORE_KEY) { state = loadState(); updateChips(); } });

  render();
  checkAchievements();
  save();
}

document.addEventListener('DOMContentLoaded', init);
