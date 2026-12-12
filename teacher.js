/* ==========================================================
   Arabic Academy — панель преподавателя (#/teacher)
   Формы для добавления слов, утверждений «правда или ложь»,
   предложений для сборки и вопросов мини-тестов уроков.
   Материалы сохраняются в черновик браузера, а кнопка «Скачать custom.js»
   создаёт файл, который нужно положить рядом с index.html.
   Проверка и подключение данных — в script.js (объект Custom).
   ========================================================== */
'use strict';

const T = { tab: 'words', edit: null, pending: null, last: { cat: 'greetings', lesson: '1-1', level: '2' } };
let W = Custom.empty(); // рабочая копия материалов, пересоздаётся при каждом показе страницы

const T_TABS = [
  ['words', 'Слова'],
  ['tf', 'Правда или ложь'],
  ['sentences', 'Предложения'],
  ['quiz', 'Мини-тесты уроков']
];
const T_INFO = {
  words: ['Новое слово', 'Слово попадёт в словарь, карточки и четыре вида тестов: перевод, поиск слова, пропущенная буква, правда или ложь.'],
  tf: ['Утверждение', 'Утверждение появится в тесте «Правда или ложь». Это может быть правило грамматики или значение слова.'],
  sentences: ['Предложение для сборки', 'Ученик расставит слова этого предложения по порядку в тесте «Собери предложение» и в большом экзамене.'],
  quiz: ['Вопрос мини-теста', 'Вопрос добавится в конец мини-теста выбранного урока. Урок засчитывается, если верно не менее 70 % ответов.']
};
const T_FORMS = { words: ['слово', 'слова', 'слов'], tf: ['утверждение', 'утверждения', 'утверждений'], sentences: ['предложение', 'предложения', 'предложений'], quiz: ['вопрос', 'вопроса', 'вопросов'] };
const countText = (tab, n) => `${n} ${plural(n, ...T_FORMS[tab])}`;
const LEVEL_LABELS = { 1: 'Лёгкое', 2: 'Среднее', 3: 'Сложное' };
const FIRST_FIELD = { words: 'ar', tf: 'text', sentences: 'ar', quiz: 'q' };
const TR_CHARS = ['ā', 'ī', 'ū', 'ḥ', 'ṣ', 'ḍ', 'ṭ', 'ẓ', 'ʿ', 'ʾ', 'š', 'ḫ', 'ḏ', 'ṯ', 'ġ'];
const NON_ARABIC = /[A-Za-zА-Яа-яЁё]/;

const norm = s => String(s || '').replace(/\s+/g, ' ').trim();
const fail = (error, field) => ({ error, field });
const wordsKey = sentence => sentence.split(' ').sort().join('|');

/* ---------- Проверка форм ---------- */
function arabicError(value, label) {
  if (!ARABIC_CHAR.test(value)) return `В поле «${label}» нужен арабский текст.`;
  if (NON_ARABIC.test(value)) return `В поле «${label}» остались русские или латинские буквы. Оставьте только арабский текст.`;
  return '';
}

const READERS = {
  words(v, index) {
    const item = { cat: v.cat, ar: norm(v.ar), tr: norm(v.tr), ru: norm(v.ru), ex: norm(v.ex), exRu: norm(v.exRu) };
    if (!item.ar) return fail('Заполните поле «Слово по-арабски».', 'ar');
    let error = arabicError(item.ar, 'Слово по-арабски');
    if (error) return fail(error, 'ar');
    if (!item.tr) return fail('Заполните поле «Транскрипция». Подойдут кнопки со специальными буквами под ней.', 'tr');
    if (!item.ru) return fail('Заполните поле «Перевод».', 'ru');
    if (item.ex) {
      error = arabicError(item.ex, 'Пример по-арабски');
      if (error) return fail(error, 'ex');
      if (!item.exRu) return fail('Добавьте перевод примера.', 'exRu');
    } else if (item.exRu) {
      return fail('Есть перевод примера, но нет самого примера. Заполните «Пример» или очистите перевод.', 'ex');
    }
    const key = stripHarakat(item.ar);
    const taken = WORDS.some(w => !w.custom && stripHarakat(w.ar) === key) ||
      W.words.some((w, i) => i !== index && stripHarakat(w.ar) === key);
    if (taken) return fail('Такое слово уже есть в словаре.', 'ar');
    return { item };
  },

  tf(v) {
    const item = { text: norm(v.text), truth: v.truth === 'true', why: norm(v.why) };
    if (item.text.length < 8) return fail('Напишите утверждение полностью (минимум 8 знаков).', 'text');
    if (v.truth !== 'true' && v.truth !== 'false') return fail('Отметьте, правда это или ложь.', 'truth');
    return { item };
  },

  sentences(v, index) {
    const item = { level: Number(v.level), ar: norm(v.ar), ru: norm(v.ru), note: norm(v.note), alt: [] };
    let error = item.ar ? arabicError(item.ar, 'Предложение по-арабски') : 'Заполните поле «Предложение по-арабски».';
    if (error) return fail(error, 'ar');
    const count = item.ar.split(' ').length;
    if (count < 2) return fail('В предложении должно быть минимум два слова. Слова разделяйте пробелами.', 'ar');
    if (count > 10) return fail('Слишком длинное предложение: не больше 10 слов.', 'ar');
    if (!item.ru) return fail('Заполните поле «Перевод».', 'ru');
    const taken = SENTENCES.some(s => s.ar === item.ar && !s.custom) || W.sentences.some((s, i) => i !== index && s.ar === item.ar);
    if (taken) return fail('Такое предложение уже есть.', 'ar');
    const lines = String(v.alt || '').split('\n').map(norm).filter(Boolean);
    for (const line of lines) {
      error = arabicError(line, 'Другие порядки слов');
      if (error) return fail(error, 'alt');
      if (wordsKey(line) !== wordsKey(item.ar)) return fail(`«${line}» не подходит: слова и огласовки должны совпадать с основным предложением, меняется только порядок.`, 'alt');
      if (line !== item.ar && !item.alt.includes(line)) item.alt.push(line);
    }
    return { item };
  },

  quiz(v) {
    const item = { lesson: v.lesson, q: norm(v.q), options: [norm(v.correct), norm(v.w1), norm(v.w2), norm(v.w3)], why: norm(v.why) };
    if (!item.q) return fail('Напишите вопрос.', 'q');
    if (!item.options[0]) return fail('Заполните поле «Правильный ответ».', 'correct');
    for (let i = 1; i <= 3; i++) if (!item.options[i]) return fail(`Заполните поле «Неверный ответ ${i}».`, 'w' + i);
    if (new Set(item.options).size < 4) return fail('Все четыре варианта ответа должны отличаться друг от друга.', 'correct');
    return { item };
  }
};

/* ---------- Разметка форм ---------- */
function tField({ name, label, value = '', ar = false, area = false, wide = false, hint = '', optional = false, max = 300 }) {
  const attrs = `name="${name}" maxlength="${max}" autocomplete="off"${ar ? ' lang="ar" dir="rtl"' : ' dir="auto"'}`;
  const control = area
    ? `<textarea class="input area${ar ? ' ar-input' : ''}" rows="${ar ? 2 : 3}" ${attrs}>${esc(value)}</textarea>`
    : `<input class="input${ar ? ' ar-input' : ''}" ${attrs} value="${esc(value)}">`;
  return `<label class="field${wide ? ' wide' : ''}"><span>${label}${optional ? ' <small class="muted">(необязательно)</small>' : ''}</span>${control}${hint ? `<small class="muted">${hint}</small>` : ''}</label>`;
}

function tSelect(name, label, options, value, wide = true) {
  return `<label class="field${wide ? ' wide' : ''}"><span>${label}</span><select class="input" name="${name}">
    ${options.map(([id, text]) => `<option value="${esc(id)}"${String(id) === String(value) ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
}

function formHtml(tab, item) {
  const it = item || {};
  if (tab === 'words') {
    return `${tSelect('cat', 'Тема', CATEGORIES.map(c => [c.id, c.title]), it.cat || T.last.cat)}
      ${tField({ name: 'ar', label: 'Слово по-арабски', value: it.ar, ar: true, max: 80, hint: 'Лучше с огласовками (харакатами): так ученики видят правильное чтение.' })}
      ${tField({ name: 'tr', label: 'Транскрипция', value: it.tr, max: 80, hint: 'Например: kitāb' })}
      <div class="t-chars wide" role="group" aria-label="Специальные буквы для транскрипции">${TR_CHARS.map(c => `<button type="button" data-action="t-insert" data-char="${c}" aria-label="Вставить ${c}">${c}</button>`).join('')}</div>
      ${tField({ name: 'ru', label: 'Перевод на русский', value: it.ru, wide: true, max: 120 })}
      ${tField({ name: 'ex', label: 'Пример предложения по-арабски', value: it.ex, ar: true, optional: true })}
      ${tField({ name: 'exRu', label: 'Перевод примера', value: it.exRu, optional: true })}`;
  }
  if (tab === 'tf') {
    return `${tField({ name: 'text', label: 'Утверждение', value: it.text, area: true, wide: true, max: 400, hint: 'Арабские слова можно вставлять прямо в русский текст.' })}
      <div class="field wide"><span>Это правда или ложь?</span><div class="radio-row">
        <label><input type="radio" name="truth" value="true"${it.truth === true ? ' checked' : ''}> Правда</label>
        <label><input type="radio" name="truth" value="false"${it.truth === false ? ' checked' : ''}> Ложь</label></div></div>
      ${tField({ name: 'why', label: 'Пояснение, которое увидит ученик после ответа', value: it.why, area: true, wide: true, max: 400, optional: true })}`;
  }
  if (tab === 'sentences') {
    return `${tField({ name: 'ar', label: 'Предложение по-арабски', value: it.ar, ar: true, wide: true, max: 200, hint: 'Слова разделяйте пробелами: из них получатся плитки для сборки.' })}
      ${tField({ name: 'ru', label: 'Перевод на русский', value: it.ru, wide: true, max: 200 })}
      ${tSelect('level', 'Сложность', [[1, 'Лёгкое'], [2, 'Среднее'], [3, 'Сложное']], it.level || T.last.level, false)}
      ${tField({ name: 'note', label: 'Пояснение после ответа', value: it.note, optional: true, max: 400 })}
      ${tField({ name: 'alt', label: 'Другие верные порядки слов', value: (it.alt || []).join('\n'), ar: true, area: true, wide: true, optional: true, max: 800, hint: 'По одному на строку. Слова те же, меняется только порядок. Без этого верным засчитывается только основной вариант.' })}`;
  }
  const options = it.options || [];
  return `${tSelect('lesson', 'Урок', LESSONS.map(l => [l.id, `${l.id.replace('-', '.')} ${l.title}`]), it.lesson || T.last.lesson)}
    ${tField({ name: 'q', label: 'Вопрос', value: it.q, area: true, wide: true, max: 400 })}
    ${tField({ name: 'correct', label: 'Правильный ответ', value: options[0], wide: true, max: 160, hint: 'Сайт сам перемешает варианты, правильный не всегда будет первым.' })}
    ${tField({ name: 'w1', label: 'Неверный ответ 1', value: options[1], max: 160 })}
    ${tField({ name: 'w2', label: 'Неверный ответ 2', value: options[2], max: 160 })}
    ${tField({ name: 'w3', label: 'Неверный ответ 3', value: options[3], max: 160 })}
    <span class="wide"></span>
    ${tField({ name: 'why', label: 'Пояснение после ответа', value: it.why, area: true, wide: true, max: 400, optional: true })}`;
}

/* ---------- Список добавленного ---------- */
function itemHtml(tab, item) {
  if (tab === 'words') {
    const cat = CATEGORIES.find(c => c.id === item.cat);
    return `<p class="ar-line" lang="ar" dir="rtl">${esc(item.ar)}</p><p><b>${rich(item.ru)}</b> <i class="tr">${esc(item.tr)}</i> <span class="tag">${esc(cat ? cat.title : '')}</span></p>`;
  }
  if (tab === 'tf') return `<p>${rich(item.text)}</p><p><span class="tag">${item.truth ? 'Правда' : 'Ложь'}</span></p>`;
  if (tab === 'sentences') {
    return `<p class="ar-line" lang="ar" dir="rtl">${esc(item.ar)}</p><p>${rich(item.ru)} <span class="tag">${LEVEL_LABELS[item.level]}</span>${item.alt.length ? ` <span class="tag">ещё порядков: ${item.alt.length}</span>` : ''}</p>`;
  }
  const lesson = LESSONS.find(l => l.id === item.lesson);
  return `<p>${rich(item.q)}</p><p class="muted">Урок ${item.lesson.replace('-', '.')}${lesson ? ` «${esc(lesson.title)}»` : ''}. Верно: <b>${smart(item.options[0])}</b></p>`;
}

function listHtml(tab) {
  const items = W[tab];
  if (!items.length) return '<p class="muted" style="margin:0">Пока ничего нет. Заполните форму выше и нажмите «Добавить».</p>';
  return `<ul class="t-list">${items.map((item, i) => `<li><div>${itemHtml(tab, item)}</div>
    <div class="btn-row"><button type="button" class="btn btn-sm btn-line" data-action="t-edit" data-i="${i}">Изменить</button>
    <button type="button" class="btn btn-sm btn-danger" data-action="t-delete" data-i="${i}">Удалить</button></div></li>`).join('')}</ul>`;
}

/* ---------- Страница ---------- */
App.routes.teacher = () => {
  W = Custom.working();
  if (T.edit !== null && !W[T.tab][T.edit]) T.edit = null;
  const editing = T.edit !== null;
  const total = W.words.length + W.tf.length + W.sentences.length + W.quiz.length;
  const dirty = !Custom.same(W, Custom.published); // отличается от файла custom.js на сайте
  const stale = !Custom.same(W, Custom.active);    // эта вкладка показывает старую версию
  const [title, info] = T_INFO[T.tab];

  const notes = [];
  if (stale) notes.push(`Новые материалы ещё не подключены к сайту в этой вкладке. <button type="button" class="btn btn-sm" data-action="t-apply">Обновить сайт</button>`);
  if (dirty) notes.push(`Изменения сохранены только в этом браузере, ученики их пока не видят. Скачайте <b>custom.js</b> и замените им файл на сайте.`);
  if (!dirty && !stale) notes.push(total ? 'Всё актуально: файл custom.js на сайте совпадает с вашими материалами.' : 'Пока ничего не добавлено. Начните с любой вкладки ниже.');

  return {
    title: 'Для преподавателя',
    html: `<div class="wrap">
      ${pageHead('Для преподавателя', 'Добавляйте свои слова и вопросы без правки кода. Эта страница не показана в главном меню.', 'لِلْمُعَلِّم')}

      <section class="card" style="margin-bottom:18px">
        <h2>Как это работает</h2>
        <ol class="prose" style="margin:0 0 12px;padding-inline-start:22px">
          <li>Добавляйте материалы на вкладках ниже. Они сразу сохраняются в этом браузере.</li>
          <li>Чтобы проверить их глазами ученика, нажмите «Обновить сайт».</li>
          <li>Когда всё готово, нажмите «Скачать custom.js» и замените им файл <b>custom.js</b> в папке сайта (на GitHub Pages загрузите его в репозиторий поверх старого).</li>
          <li>Ученики увидят новое после обновления страницы. Их прогресс сохранится.</li>
        </ol>
        ${notes.map(n => `<div class="tip">${icon('star')}<p>${n}</p></div>`).join('')}
        <p class="muted" style="margin-bottom:12px">Добавлено: ${['words', 'tf', 'sentences', 'quiz'].map(t => countText(t, W[t].length)).join(', ')}.</p>
        <div class="btn-row">
          <button type="button" class="btn btn-gold" data-action="t-download"${total ? '' : ' disabled'}>Скачать custom.js</button>
          <button type="button" class="btn btn-line" data-action="t-apply">Обновить сайт</button>
          <button type="button" class="btn btn-sm btn-danger" data-action="t-reset-ask">Отменить изменения</button>
        </div>
      </section>

      <div class="tabs" role="tablist">${T_TABS.map(([id, label]) => `<button type="button" role="tab" class="tab" data-action="t-tab" data-tab="${id}" aria-selected="${id === T.tab}">${label} <span class="muted">${W[id].length}</span></button>`).join('')}</div>

      <section class="card" style="margin-bottom:18px">
        <h2>${editing ? 'Изменить' : 'Добавить'}: ${title.toLowerCase()}</h2>
        <p class="muted">${info}</p>
        <form id="t-form" novalidate>
          <div class="t-grid">${formHtml(T.tab, editing ? W[T.tab][T.edit] : null)}</div>
          <p class="form-error" id="t-error" role="alert"></p>
          <div class="btn-row">
            <button type="submit" class="btn">${editing ? 'Сохранить изменения' : 'Добавить'}</button>
            ${editing ? '<button type="button" class="btn btn-line" data-action="t-cancel">Отмена</button>' : ''}
          </div>
        </form>
      </section>

      <section class="card"><h2>Добавлено: ${countText(T.tab, W[T.tab].length)}</h2>${listHtml(T.tab)}</section>
    </div>`,
    mount: () => {
      $('#t-form').addEventListener('submit', e => { e.preventDefault(); submitTeacherForm(e.target); });
    }
  };
};

function submitTeacherForm(form) {
  const values = Object.fromEntries(new FormData(form));
  const index = T.edit;
  const result = READERS[T.tab](values, index);
  const box = $('#t-error');
  if (result.error) {
    box.textContent = result.error;
    const field = form.elements[result.field];
    if (field) (field.length ? field[0] : field).focus();
    return;
  }

  const { item } = result;
  if (index !== null) W[T.tab][index] = item; else W[T.tab].push(item);
  if (!Custom.saveDraft(W)) {
    box.textContent = 'Браузер не разрешил сохранение (localStorage). Проверьте настройки приватности и попробуйте ещё раз.';
    return;
  }
  // Тема, урок и сложность запоминаются, чтобы не выбирать их заново для каждого вопроса
  if (item.cat) T.last.cat = item.cat;
  if (item.lesson) T.last.lesson = item.lesson;
  if (item.level) T.last.level = String(item.level);

  toast(index !== null ? 'Изменения сохранены' : 'Добавлено', 'Чтобы увидеть результат на сайте, нажмите «Обновить сайт».');
  T.edit = null;
  refresh();
  const next = $('#t-form').elements[FIRST_FIELD[T.tab]];
  if (next) next.focus({ preventScroll: true });
}

function downloadCustomFile() {
  const body = JSON.stringify(Custom.clean(W), null, 2).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const text = `/* Материалы преподавателя Arabic Academy.
   Файл создан страницей «Для преподавателя» (#/teacher). Положите его рядом с index.html, заменив старый. */
var CUSTOM_CONTENT = ${body};
`;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/javascript;charset=utf-8' }));
  link.download = 'custom.js';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

/* ---------- Кнопки ---------- */
Object.assign(App.actions, {
  't-tab': el => { T.tab = el.dataset.tab; T.edit = null; refresh(); },
  't-edit': el => {
    T.edit = Number(el.dataset.i);
    refresh();
    $('#t-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
  },
  't-cancel': () => { T.edit = null; refresh(); },
  't-insert': el => {
    const input = el.closest('form').elements.tr;
    input.setRangeText(el.dataset.char, input.selectionStart, input.selectionEnd, 'end');
    input.focus();
  },
  't-delete': el => {
    T.pending = Number(el.dataset.i);
    openModal(`<h2 style="padding-right:48px">Удалить из списка?</h2>
      <div style="margin-bottom:16px">${itemHtml(T.tab, W[T.tab][T.pending])}</div>
      <div class="btn-row"><button type="button" class="btn btn-danger" data-action="t-delete-yes">Удалить</button>
      <button type="button" class="btn" data-action="close-modal">Оставить</button></div>`);
  },
  't-delete-yes': () => {
    W = Custom.working();
    if (T.pending !== null && W[T.tab][T.pending]) {
      W[T.tab].splice(T.pending, 1);
      Custom.saveDraft(W);
    }
    T.pending = null;
    T.edit = null;
    closeModal();
    refresh();
  },
  't-download': () => {
    downloadCustomFile();
    toast('Файл custom.js скачан', 'Замените им старый файл в папке сайта и обновите страницу.');
  },
  't-apply': () => location.reload(),
  't-reset-ask': () => openModal(`<h2 style="padding-right:48px">Отменить изменения?</h2>
    <p>Всё, что вы добавили в этом браузере и не успели скачать, будет удалено. Панель вернётся к файлу custom.js, который лежит на сайте.</p>
    <div class="btn-row"><button type="button" class="btn btn-danger" data-action="t-reset-yes">Отменить изменения</button>
    <button type="button" class="btn" data-action="close-modal">Оставить</button></div>`),
  't-reset-yes': () => { Custom.clearDraft(); location.reload(); }
});
