// UI strings for the HTML lesson page and for messages the hooks show to the user.
// Inlined into the HTML page as data, so keep it plain JSON-like values.

export const STRINGS = {
  uz: {
    tabs: { story: 'Hikoya', topics: 'Mavzular', practice: 'Mashqlar', words: 'Soʻzlar', interview: 'Intervyu' },
    star: { situation: 'Vaziyat', task: 'Vazifa', action: 'Nima qildim', result: 'Natija' },
    interviewIntro: 'Intervyuda bu ishni shunday aytib bering (ovoz chiqarib mashq qiling):', translation: 'Tarjimasi', followUps: 'Intervyuer yana nimani soʻraydi', modelAnswer: 'Namuna javob', checks: 'Nimani tekshiradi',
    kind: { QUIZ: 'Test', ORDER: 'Tartiblash', SCENARIO: 'Vaziyat', BUG: 'Xatoni toping' },
    bugAsk: 'Bu kodda xato qayerda va nega? Avval oʻzingiz toping.', bugIs: 'Xato', bugLines: 'qator', fixed: 'Tuzatilgan kod', hint: 'Maslahat', found: 'Topdim', notFound: 'Topolmadim',
    category: { WHY: 'Nega?', PROBLEM: 'Muammo', VERIFY: 'Tekshiruv', WHAT_IF: 'Agar…', CONCEPT: 'Tushuncha' },
    timeline: { DECISION: 'Qaror', PROBLEM: 'Muammo', VERIFY: 'Tekshiruv', STEP: 'Qadam' },
    symptom: 'Belgisi', cause: 'Sababi', fix: 'Yechim', evidence: 'Qayerda',
    correct: 'Toʻgʻri!', wrong: 'Notoʻgʻri', rightAnswer: 'Toʻgʻri javob',
    check: 'Tekshirish', showAnswer: 'Javobni koʻrish', next: 'Keyingisi', up: 'Yuqoriga', down: 'Pastga',
    struggled: 'Qiynaldim', managed: 'Uddaladim', takeaways: 'Xulosalar', yourDraft: 'Javobingizni yozing (ixtiyoriy)',
    onlyMistakes: 'Faqat xatolar', all: 'Hammasi', reset: 'Progressni tozalash', resetConfirm: 'Bu darsdagi progress oʻchirilsinmi?',
    progress: (done, total, ok) => `${done}/${total} yechildi · ${ok} toʻgʻri`,
    stack: 'Stek', request: 'Soʻrov', sources: 'Manbalar', related: 'Journey savollari', level: 'Daraja',
    empty: 'Bu yerda hozircha hech narsa yoʻq.', orderHint: 'Qadamlarni ↑ ↓ bilan toʻgʻri tartibga qoʻying.',
    orderOk: 'Tartib toʻgʻri!', orderWrong: 'Tartib notoʻgʻri. Toʻgʻri tartib:',
    generated: 'Claude Code + journey-lessons bilan yaratildi',
    hook: {
      saved: (n, path) => `journey-lessons: dars saqlandi (${n} ta savol) → ${path}`,
      sealed: (n, path) => `journey-lessons: dars shifrlab saqlandi (${n} ta savol) → ${path} — Journey → Loyiha darslari → Import`,
      badKey: 'journey-lessons: journey_key notoʻgʻri (jlk1_ bilan boshlanadi) — dars saqlanmadi. Kalitni Journey → Sozlamalar → Claude plugin’dan qayta nusxalang: /plugin configure',
    },
  },
  ru: {
    tabs: { story: 'История', topics: 'Темы', practice: 'Задания', words: 'Слова', interview: 'Интервью' },
    star: { situation: 'Ситуация', task: 'Задача', action: 'Что я сделал', result: 'Результат' },
    interviewIntro: 'Так расскажите об этой работе на интервью (тренируйтесь вслух):', translation: 'Перевод', followUps: 'Что ещё спросит интервьюер', modelAnswer: 'Пример ответа', checks: 'Что проверяют',
    kind: { QUIZ: 'Тест', ORDER: 'Порядок', SCENARIO: 'Ситуация', BUG: 'Найдите ошибку' },
    bugAsk: 'Где в этом коде ошибка и почему? Сначала найдите сами.', bugIs: 'Ошибка', bugLines: 'строка', fixed: 'Исправленный код', hint: 'Подсказка', found: 'Нашёл', notFound: 'Не нашёл',
    category: { WHY: 'Почему?', PROBLEM: 'Проблема', VERIFY: 'Проверка', WHAT_IF: 'Что если…', CONCEPT: 'Понятие' },
    timeline: { DECISION: 'Решение', PROBLEM: 'Проблема', VERIFY: 'Проверка', STEP: 'Шаг' },
    symptom: 'Симптом', cause: 'Причина', fix: 'Решение', evidence: 'Где',
    correct: 'Верно!', wrong: 'Неверно', rightAnswer: 'Правильный ответ',
    check: 'Проверить', showAnswer: 'Показать ответ', next: 'Дальше', up: 'Выше', down: 'Ниже',
    struggled: 'Было трудно', managed: 'Справился', takeaways: 'Выводы', yourDraft: 'Ваш ответ (необязательно)',
    onlyMistakes: 'Только ошибки', all: 'Все', reset: 'Сбросить прогресс', resetConfirm: 'Сбросить прогресс этого урока?',
    progress: (done, total, ok) => `${done}/${total} решено · ${ok} верно`,
    stack: 'Стек', request: 'Запрос', sources: 'Источники', related: 'Вопросы Journey', level: 'Уровень',
    empty: 'Здесь пока ничего нет.', orderHint: 'Расставьте шаги в правильном порядке кнопками ↑ ↓.',
    orderOk: 'Порядок верный!', orderWrong: 'Порядок неверный. Правильный порядок:',
    generated: 'Создано в Claude Code + journey-lessons',
    hook: {
      saved: (n, path) => `journey-lessons: урок сохранён (${n} вопросов) → ${path}`,
      sealed: (n, path) => `journey-lessons: урок зашифрован и сохранён (${n} вопросов) → ${path} — Journey → Уроки проектов → Импорт`,
      badKey: 'journey-lessons: неверный journey_key (начинается с jlk1_) — урок не сохранён. Скопируйте ключ в Journey → Настройки → Claude plugin: /plugin configure',
    },
  },
  en: {
    tabs: { story: 'Story', topics: 'Topics', practice: 'Practice', words: 'Words', interview: 'Interview' },
    star: { situation: 'Situation', task: 'Task', action: 'Action', result: 'Result' },
    interviewIntro: 'Tell this work in an interview like this (practise aloud):', translation: 'Translation', followUps: 'Follow-up questions', modelAnswer: 'Model answer', checks: 'What it checks',
    kind: { QUIZ: 'Quiz', ORDER: 'Order', SCENARIO: 'Scenario', BUG: 'Find the bug' },
    bugAsk: 'Where is the bug in this code, and why? Find it yourself first.', bugIs: 'The bug', bugLines: 'line', fixed: 'Fixed code', hint: 'Hint', found: 'I found it', notFound: 'I missed it',
    category: { WHY: 'Why?', PROBLEM: 'Problem', VERIFY: 'Verify', WHAT_IF: 'What if…', CONCEPT: 'Concept' },
    timeline: { DECISION: 'Decision', PROBLEM: 'Problem', VERIFY: 'Verification', STEP: 'Step' },
    symptom: 'Symptom', cause: 'Cause', fix: 'Fix', evidence: 'Where',
    correct: 'Correct!', wrong: 'Wrong', rightAnswer: 'Right answer',
    check: 'Check', showAnswer: 'Show answer', next: 'Next', up: 'Up', down: 'Down',
    struggled: 'I struggled', managed: 'I got it', takeaways: 'Takeaways', yourDraft: 'Your answer (optional)',
    onlyMistakes: 'Only mistakes', all: 'All', reset: 'Reset progress', resetConfirm: 'Reset progress for this lesson?',
    progress: (done, total, ok) => `${done}/${total} done · ${ok} correct`,
    stack: 'Stack', request: 'Request', sources: 'Sources', related: 'Journey questions', level: 'Level',
    empty: 'Nothing here yet.', orderHint: 'Put the steps in the right order with ↑ ↓.',
    orderOk: 'The order is right!', orderWrong: 'The order is wrong. Right order:',
    generated: 'Made with Claude Code + journey-lessons',
    hook: {
      saved: (n, path) => `journey-lessons: lesson saved (${n} questions) → ${path}`,
      sealed: (n, path) => `journey-lessons: lesson encrypted and saved (${n} questions) → ${path} — Journey → Project lessons → Import`,
      badKey: 'journey-lessons: journey_key is not valid (it starts with jlk1_) — the lesson was not saved. Copy the key again from Journey → Settings → Claude plugin: /plugin configure',
    },
  },
}

/** @param {string | undefined | null} lang */
export function t(lang) {
  return STRINGS[/** @type {'uz'|'ru'|'en'} */ (lang)] ?? STRINGS.uz
}
