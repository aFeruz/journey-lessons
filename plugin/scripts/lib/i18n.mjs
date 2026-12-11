// UI strings for the HTML lesson page and for messages the hooks show to the user.
// Inlined into the HTML page as data, so keep it plain JSON-like values.

export const STRINGS = {
  uz: {
    tabs: { story: 'Hikoya', topics: 'Mavzular', practice: 'Mashqlar', words: 'Soʻzlar' },
    kind: { QUIZ: 'Test', ORDER: 'Tartiblash', SCENARIO: 'Vaziyat' },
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
      sent: (host) => `journey-lessons: ${host} ga yuborildi — Journey → Loyiha darslari`,
      queued: 'journey-lessons: tarmoq yoʻq — dars navbatga qoʻyildi, keyingi sessiyada yuboriladi',
      unauthorized: 'journey-lessons: token notoʻgʻri yoki bekor qilingan (401) — /plugin configure orqali yangilang',
      rejected: (msg) => `journey-lessons: server darsni qabul qilmadi: ${msg}`,
      flushed: (n) => `journey-lessons: navbatdagi ${n} ta dars yuborildi`,
    },
  },
  ru: {
    tabs: { story: 'История', topics: 'Темы', practice: 'Задания', words: 'Слова' },
    kind: { QUIZ: 'Тест', ORDER: 'Порядок', SCENARIO: 'Ситуация' },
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
      sent: (host) => `journey-lessons: отправлено на ${host} — Journey → Уроки проектов`,
      queued: 'journey-lessons: нет сети — урок в очереди, отправится в следующей сессии',
      unauthorized: 'journey-lessons: токен неверный или отозван (401) — обновите через /plugin configure',
      rejected: (msg) => `journey-lessons: сервер не принял урок: ${msg}`,
      flushed: (n) => `journey-lessons: отправлено уроков из очереди: ${n}`,
    },
  },
  en: {
    tabs: { story: 'Story', topics: 'Topics', practice: 'Practice', words: 'Words' },
    kind: { QUIZ: 'Quiz', ORDER: 'Order', SCENARIO: 'Scenario' },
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
      sent: (host) => `journey-lessons: sent to ${host} — Journey → Project lessons`,
      queued: 'journey-lessons: offline — lesson queued, it will be sent in the next session',
      unauthorized: 'journey-lessons: token is wrong or revoked (401) — update it with /plugin configure',
      rejected: (msg) => `journey-lessons: the server did not accept the lesson: ${msg}`,
      flushed: (n) => `journey-lessons: sent ${n} queued lesson(s)`,
    },
  },
}

/** @param {string | undefined | null} lang */
export function t(lang) {
  return STRINGS[/** @type {'uz'|'ru'|'en'} */ (lang)] ?? STRINGS.uz
}
