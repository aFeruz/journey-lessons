---
name: lesson
description: Write a lesson pack (quiz + explanations) about the coding work done in this session. Use when the journey-lessons Stop hook asks for a lesson, or when the user asks for a lesson, quiz or study notes about what was just built or fixed.
argument-hint: "[what to focus on]"
---

# Lesson pack

Turn this session's work into a **lesson** the user studies later: what was built, **why** each choice was made, which **problems** appeared and how they were fixed, how the result was **verified**, and **what-if** questions with answer options. The user must be able to own and defend this change in a code review or a job interview after studying it.

Settings: language `${user_config.language}`, lesson folder `${user_config.output_dir}`, plugin data `${CLAUDE_PLUGIN_DATA}`.
If the user gave a focus (`$ARGUMENTS`), weight topics and items toward it.

Everything needed is on this page: the plugin's own files sit outside the project, so work from here rather than opening them.

## Steps

1. **Settings.** Look for `.journey-lessons.json` in the project root. `"enabled": false` → write a lesson only if the user asked for one in this conversation; otherwise tell them lessons are off for this project and stop. Its `"language"` overrides the configured language.
   Done when you know the lesson language.

2. **Record.** Reconstruct what happened from this conversation, then check it against the repository: `git status --short`, `git diff --stat`, and `git log --oneline -15` when commits were made. Write down for yourself:
   - every **decision** (what was chosen, the alternatives, the reason);
   - every **problem**: symptom → cause → fix, with the exact error text or log line;
   - every **verification**: the command, test or check, and what it proved;
   - the **evidence** for each: a file path, a command, an error message.
   Done when every changed file is explained by a decision, a problem fix or a step in your record.

3. **Topics.** Pick 2–5 topics: the concepts the user needs to understand this change (a library, a pattern, a failure mode), named generally (`jpa-n-plus-one`, not `fix-order-page`). Matching Journey questions for `topics[].related` come from:
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/related.mjs" --data "${CLAUDE_PLUGIN_DATA}" <keyword> <keyword>`
   Use only slugs it prints. `NO_INDEX`, `NO_MATCH`, or a command that cannot run → leave `related` out and go on.
   Done when each topic has a key, a title and a one-line summary.

4. **Items.** Write the timeline, topic explanations, items and words by the **Writing rules** and the **Language guide** below, in the shape of **Format**.
   Done when the pack meets every count in the size and category tables and every WHY/PROBLEM/VERIFY item has `evidence` from your record.

5. **Write.** Save the pack with the Write tool as `<id>.journey.json` in your scratchpad directory (if you have none, in the lesson folder). A hook validates it, saves a copy and an HTML page in the lesson folder, and uploads it to Journey when that is configured. If the hook reports problems, fix every one and write the file again.
   An existing pack for this session (the Stop hook names it): read it, keep `id` and all existing item slugs, add the new work, increase `revision`, update `updatedAt`.
   Done when the hook reports the pack as valid.

6. **Tell the user**, in the lesson language, in 3–5 lines: the topics, the number of questions, the HTML page path, where it went (Journey or local only, as the hook said), and that `/journey-lessons:quiz` asks a few of the questions right here. Then repeat any question you had asked the user before the lesson.

## Format (v1)

One UTF-8 JSON file named `<id>.journey.json`. The hook's validator is the authority; its error messages name the field to fix.

```jsonc
{
  "format": "journey-lesson-pack", "version": 1, "language": "uz",       // uz | ru | en
  "id": "orders-api-20261211-pagination",          // <project>-<yyyymmdd>-<task>, [a-z0-9-], ≤ 70
  "revision": 1,                                   // +1 on every update of the same pack
  "createdAt": "2026-12-11T15:40:00+05:00", "updatedAt": "2026-12-11T15:40:00+05:00",
  "generator": "journey-lessons 1.0.0",
  "project": { "name": "orders-api", "stack": ["Java 21", "Spring Boot 3.5"] },   // stack optional, ≤ 20
  "task": { "title": "…", "request": "the user's ask, short (optional)", "summary": "markdown: what was done" },
  "timeline": [                                    // optional, ≤ 20
    { "type": "PROBLEM", "title": "…", "body": "markdown",          // DECISION | PROBLEM | VERIFY | STEP
      "symptom": "…", "cause": "…", "fix": "…", "evidence": "src/…/OrderService.java, mvn test" }
  ],
  "topics": [                                      // 1–8; every topic gets at least one item
    { "key": "jpa-n-plus-one", "title": "…", "summary": "one line", "explanation": "markdown ≤ 12000 chars",
      "related": ["n-plus-one-problem"],           // optional, ≤ 5, only slugs related.mjs printed
      "sources": [{ "label": "…", "url": "https://…" }] }            // optional
  ],
  "items": [                                       // 1–40
    { "slug": "why-page-counts", "kind": "QUIZ", "topic": "jpa-n-plus-one", "category": "WHY",
      "level": "middle", "title": "…", "question": "simple English", "questionLocal": "translation",
      "code": "≤ 25 lines (optional)", "lang": "java",
      "options": ["…", "…", "…", "…"], "answer": "…", "explanation": "markdown",
      "evidence": "OrderService.page()", "sources": [] },
    { "slug": "…", "kind": "ORDER", "topic": "…", "category": "PROBLEM", "level": "junior", "title": "…",
      "question": "…", "questionLocal": "…", "sequence": ["step 1", "step 2", "step 3", "step 4"], "explanation": "…" },
    { "slug": "…", "kind": "SCENARIO", "topic": "…", "category": "WHAT_IF", "level": "senior", "title": "…",
      "context": "markdown: the situation with numbers and environment",
      "steps": [{ "title": "…", "prompt": "…", "answer": "…" }], "takeaways": ["…"] }
  ],
  "words": [{ "term": "to roll back", "translation": "…", "example": "…" }]          // optional, ≤ 30
}
```

- Common item fields: `slug` (kebab-case ≤ 48, unique in the pack, never changed after the first revision), `kind`, `topic` (a `topics[].key`), `category` (`WHY` | `PROBLEM` | `VERIFY` | `WHAT_IF` | `CONCEPT`), `level` (`junior` | `middle` | `senior`), `title`, optional `evidence` and `sources`.
- **QUIZ**: `options` are exactly 4 different strings; `answer` is one of them, character for character. `questionLocal` is left out when the language is `en`.
- **ORDER**: `sequence` holds 4–8 different steps in the RIGHT order (the app shuffles them); no `options`/`answer`.
- **SCENARIO**: `steps` holds 2–6 entries (the answer is revealed after the user thinks); `takeaways` ≤ 8 short strings; no `question`/`options`.
- Markdown: headings, lists, tables, inline code, fenced code with a language, links. ```` ```mermaid ```` renders in Journey; the HTML page shows it as code.
- Size: the file ≤ 1 MB, everything except items ≤ 200 KB, one item ≤ 32 KB.
- `sources`: only http(s) pages you opened or verified in this session; otherwise leave them out.
- Rejected as secrets: private keys, tokens (`ghp_…`, `sk-…`, `AKIA…`, JWTs, `jl_…`), passwords, `user:pass@` URLs. Write placeholders: `${DB_PASSWORD}`, `<token>`.
- Warnings (the file is still accepted, but fix them): a topic without items, every QUIZ answer in the same position, ASCII `'` in Uzbek text.

## Writing rules

The reader is the developer who asked for this work. They know how to code, but Claude did the typing, so the lesson closes the gap between "it works" and "I understand it and can defend it in a review or an interview". Write a **lesson**, not a changelog: every item teaches one idea through what really happened in this project.

### Size

| Work in the session | Items | Topics |
|---|---|---|
| small (1–5 files, one idea) | 8–10 | 2–3 |
| medium | 12–15 | 3–4 |
| large (many files, several problems) | 16–20 | 4–5 |

| Category | Count | What it asks |
|---|---|---|
| `WHY` | ≥ 2 | why this library / pattern / setting / design was chosen, and why not the obvious alternative |
| `PROBLEM` | 1 per real problem | which cause explains this symptom; what a log line or error means |
| `VERIFY` | ≥ 1 | how we know it works; which test or check proves it; what a check would miss |
| `WHAT_IF` | ≥ 2 | a realistic production situation near this work: "what would you do first?" |
| `CONCEPT` | 1–4 | the general knowledge underneath (only what the user needs for this change) |

Add one `ORDER` item when the work had a natural sequence (debugging steps, request flow, migration order) and one `SCENARIO` when a real multi-step problem happened (replay it as an incident: context → 2–6 steps → takeaways). Both count toward their category.

### Grounding

- `WHY`, `PROBLEM` and `VERIFY` items describe only what really happened in this session and carry `evidence`: the file, command or log line. A session without problems gets no PROBLEM item.
- `WHAT_IF` and `CONCEPT` items may generalise, but stay close to this stack and this code.
- Facts (defaults, versions, API names, error texts) are correct for the versions in `project.stack`. When unsure, check the project's code or the official docs, or phrase the item at a level you are sure of.
- Quote error messages exactly: they are what the user will search for next time.

### Quiz questions

- `question`: one or two short sentences in simple English (A2–B1), phrased the way an interviewer or a reviewer would ask. Code goes in `code` + `lang`.
- `options`: four answers of similar length and style. The three wrong ones are **distractors**: real misconceptions a developer might hold (the fix that hides the symptom, the cause that looks right, the rule from an older version). Each option stands on its own; the right one is no longer or more detailed than the rest.
- The position of the right answer varies across the pack.

### Explanations

Each QUIZ/ORDER `explanation` (80–250 words, in the lesson language) has three parts:

1. Why the right answer is right: the mechanism, not a restatement.
2. Why each distractor is wrong: one line each.
3. The project label (see the language guide) with one or two lines tying it to what happened here (file, decision, error).

Use a table, a short code block or a ```` ```mermaid ```` diagram (`flowchart`, `sequenceDiagram`, `stateDiagram-v2`) when it explains faster than prose.

Topic `explanation` (150–400 words): the concept in general, then how this project used it, then the trade-off or the trap. End with what to remember.

### Timeline and words

- `timeline`: 3–10 entries in the order things happened: decisions, problems (symptom → cause → fix), verifications. It is the story of the session; items quiz it.
- `words`: 3–8 English terms from this work worth learning (beyond everyday ones like *function*), each with a short translation and an example sentence from this context.

### Safety

The lesson may leave the computer (HTML file, Journey upload), so it holds only what is safe to share: placeholders for configuration (`${DB_PASSWORD}`, `<api-key>`), example data instead of personal or customer data, `<internal-host>` instead of internal hostnames or IPs. Code excerpts keep to the lines that teach (≤ 25).

## Language guide

All three languages: `options` and `sequence` in simple English, short. Technical terms stay in English (`HashMap`, `@Transactional`, connection pool, N+1, rollback).

**`uz` (Uzbek)**
- `question` in simple English, `questionLocal` a natural Uzbek translation. Everything else (titles, summaries, explanations, timeline, scenario text, takeaways, word translations) in **Uzbek, Latin script**.
- Letters: **ʻ (U+02BB)** in oʻ and gʻ: `boʻlsa`, `toʻgʻri`, `qoʻshildi`. **ʼ (U+02BC)** for the apostrophe after a word or a term: `DTOʼga`, `Springʼda`, `taʼsir`, `maʼlumot`. The ASCII `'` belongs to code only.
- Address the reader as *siz*. Short sentences, active voice: "Hibernate har bir buyurtma uchun alohida soʻrov yubordi."
- Labels inside explanations: **Bu loyihada:**, **Tuzoq:**, **Eslab qoling:**.
- Local examples (banks, payments, marketplaces) are written as "… turidagi" ("Payme turidagi toʻlov tizimi"), as illustrations rather than facts about a real company's internals.
- `words`: `term` in English, `translation` in Uzbek with a short note in brackets, `example` in simple English.

**`ru` (Russian)**
- `question` in simple English, `questionLocal` a natural Russian translation. Everything else in **Russian**; terms in English or in the form Russian developers use (пул соединений, откат).
- Address the reader as *вы*. Short sentences, active voice: «Hibernate отправил отдельный запрос для каждого заказа».
- Labels inside explanations: **В этом проекте:**, **Ловушка:**, **Запомните:**.
- `words`: `term` in English, `translation` in Russian with a short note in brackets, `example` in simple English.

**`en` (English)**
- Everything in **plain English** (B1): short sentences, common words, active voice. Leave out `questionLocal`.
- Define a term the first time it appears ("a connection pool — a set of open database connections the app reuses").
- Labels inside explanations: **In this project:**, **Trap:**, **Remember:**.
- `words`: `term` is the word or phrase, `translation` a one-line plain-English definition, `example` a sentence from this work.
