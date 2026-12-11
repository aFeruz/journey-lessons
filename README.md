# journey-lessons

A Claude Code plugin that turns the work Claude just did in your project into a **lesson** you can study.

When you let Claude build or fix something (often in auto mode), the code works, but you may not know *why* it works. After a task, this plugin asks Claude to write a lesson about that session:

- **Story**: what was decided and why, which problems appeared (symptom → cause → fix), how the result was verified.
- **Topics**: short explanations of the concepts behind the change, tied to your code.
- **Practice**: multiple-choice questions (why / problem / verify / *what would you do if…* / concept), an ordering task, incident-style scenarios and a "find the bug" task built from a bug that was really fixed.
- **Words**: English terms from the work, with translations.
- **Interview**: the work as a short STAR story in simple English that you can say aloud, with the follow-up questions an interviewer would ask and model answers.

Every lesson is saved as a `.journey.json` file and a **self-contained HTML quiz page** (works offline, progress is kept in the browser). With a key from the [Journey](https://voxy.uz) study app, it is saved instead as an **encrypted `.journey` file that only your Journey app can open**. The plugin sends nothing over the network.

Lessons are written in **Uzbek** (default), **Russian** or **English**. Questions are always also given in simple English, the way an interviewer would ask them.

[Oʻzbekcha README](README.uz.md)

## Install

Requires Claude Code and Node.js 18+.

```text
/plugin marketplace add aFeruz/journey-lessons
/plugin install journey-lessons@journey-lessons
```

Restart Claude Code (or run `/reload-plugins`). Settings: `/plugin configure journey-lessons@journey-lessons`.

| Setting | Default | Meaning |
|---|---|---|
| `language` | `uz` | `uz`, `ru` or `en` |
| `output_dir` | `~/journey-lessons` | where lessons are saved |
| `auto_trigger` | `true` | write a lesson automatically after a task |
| `min_files` | `3` | how many changed files start an automatic lesson |
| `ask_first` | `false` | Claude asks "do you want a lesson?" after the task and writes it only if you say yes |
| `think_first` | `false` | before a coding task Claude asks how *you* would approach it, then compares your plan with what it did |
| `lesson_size` | `full` | `full`: 8–20 questions; `short`: 5–6 questions, quicker and cheaper |
| `writer_model` | `main` | `sonnet` or `haiku`: your model collects the facts and a cheaper model writes the lesson |
| `journey_key` | empty | `jlk1_…` key from Journey → Settings → Claude plugin; set → lessons are saved encrypted for Journey only |
| `neutral_names` | `false` | name encrypted lessons `lesson-<code>.journey`, so the file name says nothing about your work |

## Use

- **Automatic**: when a session has changed at least `min_files` files, Claude writes a lesson before it finishes. If you keep working in the same session, the next lesson updates the same file.
- **By hand**: `/journey-lessons:lesson [focus]`
- **From git history**: `/journey-lessons:lesson --since <commit>` writes a lesson about the commits since that point: work done without the plugin, or somebody else's pull request.
- **About existing code**: `/journey-lessons:explore <path>` writes a lesson about how a folder, module or feature works. Useful in a codebase you have just joined.
- **Mock interview**: `/journey-lessons:interview [focus]` asks five interview questions in English about the work, one at a time. After each answer you get separate feedback on the content and on your English, a corrected version of your own answer, and a model answer.
- **Quick quiz in the terminal**: `/journey-lessons:quiz [pack id]` asks up to 5 questions from the latest lesson.
- The full lesson: open `~/journey-lessons/<id>.html` in a browser, or, with a Journey key, open `~/journey-lessons/<id>.journey` in Journey (see below).

### Cost

A lesson is extra work for Claude. On a small task, a `full` lesson written by a large model cost about $2 and 8 minutes in our test; `lesson_size: short` with `writer_model: haiku` cost about $1.10 and 3.5 minutes for the same task. `ask_first` lets you decide each time.

## Per-project settings

Put `.journey-lessons.json` in a project root:

```json
{ "enabled": false }
```

| Key | Effect |
|---|---|
| `"enabled": false` | no automatic lessons in this project (you can still ask for one) |
| `"language": "ru"` | lesson language for this project |

## Encrypted lessons for Journey

The Journey app makes a key pair. Its public half is the `jlk1_…` key you give the plugin; the private half never leaves Journey. Each lesson is encrypted with a fresh one-time key (ECDH P-256 → HKDF-SHA-256 → AES-256-GCM, WebCrypto), so:

- only the Journey app with that key can open a `.journey` file; the plugin itself cannot read it back;
- the plain file Claude wrote is deleted once the encrypted one is saved, and no HTML page is made;
- a changed or damaged file does not open.

The quiz and interview commands cannot read encrypted lessons; they work with the lesson Claude just wrote in the same conversation, or with the repository itself.

Getting the file into Journey:

- **Computer (Chrome or Edge)**: in Journey → "Loyiha darslari" → Import → "papkani ulash", point Journey at the lesson folder once. New and updated lessons are then imported whenever Journey is open.
- **Phone (Journey app 2.8+)**: send the `.journey` file to the phone (Telegram, Drive, any way) and tap it, or share it to Journey. Putting `output_dir` in a cloud-drive folder makes the files show up on the phone by themselves; they are encrypted, and `neutral_names` hides the project name too.

### Weak topics

When the lesson folder is linked, Journey writes `journey-focus.json` into it: the titles of the topics you answer worst, with scores, and nothing else. The plugin reads it (it never writes it) and, where a task really touches one of those topics, asks Claude for one or two extra questions on it. Delete the file to turn this off.

## Privacy

- The plugin makes no network requests: lessons are only saved in `output_dir`.
- Claude Code keeps its own conversation history on your computer, and the lesson is written in that conversation.
- `journey-focus.json` (optional, written by Journey) is read as data: only cleaned topic titles and numbers from it reach Claude.
- The validator rejects lessons that contain things that look like secrets (private keys, tokens, passwords, `user:pass@` URLs). Claude is told to use placeholders and to keep code excerpts short.
- The plugin collects no telemetry.

## How it works

| Part | File |
|---|---|
| Lesson writing instructions (format, rules, sources) | `plugin/skills/lesson/` |
| Lesson about existing code, mock interview, terminal quiz | `plugin/skills/explore/`, `plugin/skills/interview/`, `plugin/skills/quiz/` |
| Cheaper writer for the lesson (generated from the lesson skill: `npm run build:agent`) | `plugin/agents/lesson-writer.md` |
| Tracks changed files, validates, encrypts and saves lessons | `plugin/scripts/track.mjs` (PostToolUse hook) |
| Asks for a lesson when enough files changed | `plugin/scripts/stop.mjs` (Stop hook) |
| "Think first" note at session start (only when the setting is on) | `plugin/scripts/session-start.mjs` (SessionStart hook) |
| Settings and weak topics for a lesson asked by hand (only for `/journey-lessons:lesson` and `:explore`) | `plugin/scripts/prompt.mjs` (UserPromptSubmit hook) |
| Weak topics from Journey | `plugin/scripts/lib/focus.mjs` |
| Format and validator | `plugin/scripts/lib/lesson-pack.mjs` |
| Encryption (shared with the Journey app) | `plugin/scripts/lib/sealed.mjs` |
| HTML page | `plugin/scripts/render-html.mjs` |

Tests: `npm test`.

## Notes

- This is an independent community plugin. It is not made, endorsed or supported by Anthropic. "Claude" and "Claude Code" are trademarks of Anthropic and are used here only to say what the plugin works with.
- Writing a lesson is extra work for Claude, so it uses your Claude usage: for a small task the lesson can take as long as the task itself. Make it cheaper with `lesson_size` and `writer_model`, decide each time with `ask_first`, turn automatic lessons off with `auto_trigger`, raise `min_files`, or switch a project off with `.journey-lessons.json`.
- "Find the bug" items open in Journey 2.8 or newer; an older Journey app rejects a lesson that contains one. The HTML page always shows them.

## License

MIT
