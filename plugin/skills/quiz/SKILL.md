---
name: quiz
description: Ask a few questions from the latest lesson pack right here in the terminal.
argument-hint: "[pack id or path]"
disable-model-invocation: true
allowed-tools: Bash(node:*), PowerShell(node:*)
---

# Quiz from a lesson pack

1. Load the questions:
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/latest.mjs" --out "${user_config.output_dir}" $ARGUMENTS`
   It prints JSON with the pack's `language`, `title` and `quiz` items (what-if and problem questions first).
   - `"error": "sealed"`: the lessons are encrypted for the Journey app. If you wrote a lesson pack earlier in this conversation, use its QUIZ items instead; otherwise tell the user to open the lesson in Journey → "Loyiha darslari" and stop.
   - Any other `error`: tell the user (no lesson yet → it appears after a task, or with `/journey-lessons:lesson`) and stop.

2. Ask up to 5 questions one at a time with the AskUserQuestion tool. For each:
   - `question`: the English `question`, then `questionLocal` on a new line when present; include `code` in a fenced block when present.
   - `header`: the category in the pack language, ≤ 12 characters.
   - `options`: four entries in the given order, labels `A`–`D`, each description the option text unchanged.
   After each answer, reply in the pack language: right or wrong, the right answer, and a short version of `explanation` (3–6 lines: the mechanism and why the chosen distractor is wrong). An answer typed into "Other" counts as wrong unless it clearly means the right option.

3. Finish with the score (`3/5`), the topics to review, and where the full lesson is: the HTML page (same folder, `<id>.html`) for a plain pack, Journey → "Loyiha darslari" for an encrypted one.
