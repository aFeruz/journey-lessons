# journey-lessons

A Claude Code plugin that turns the work Claude just did in your project into a **lesson** you can study.

When you let Claude build or fix something (often in auto mode), the code works, but you may not know *why* it works. After a task, this plugin asks Claude to write a lesson about that session:

- **Story**: what was decided and why, which problems appeared (symptom → cause → fix), how the result was verified.
- **Topics**: short explanations of the concepts behind the change, tied to your code.
- **Practice**: multiple-choice questions (why / problem / verify / *what would you do if…* / concept), an ordering task and incident-style scenarios.
- **Words**: English terms from the work, with translations.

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
| `journey_key` | empty | `jlk1_…` key from Journey → Settings → Claude plugin; set → lessons are saved encrypted for Journey only |

## Use

- **Automatic**: when a session has changed at least `min_files` files, Claude writes a lesson before it finishes. If you keep working in the same session, the next lesson updates the same file.
- **By hand**: `/journey-lessons:lesson [focus]`
- **Quick quiz in the terminal**: `/journey-lessons:quiz [pack id]` asks up to 5 questions from the latest lesson.
- The full lesson: open `~/journey-lessons/<id>.html` in a browser, or, with a Journey key, import `~/journey-lessons/<id>.journey` in Journey → "Loyiha darslari" (on a phone: send the file to it and pick it there).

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

The quiz command cannot read encrypted lessons; it works with the lesson Claude just wrote in the same conversation.

## Privacy

- The plugin makes no network requests: lessons are only saved in `output_dir`.
- Claude Code keeps its own conversation history on your computer, and the lesson is written in that conversation.
- The validator rejects lessons that contain things that look like secrets (private keys, tokens, passwords, `user:pass@` URLs). Claude is told to use placeholders and to keep code excerpts short.
- The plugin collects no telemetry.

## How it works

| Part | File |
|---|---|
| Lesson writing instructions | `plugin/skills/lesson/` |
| Terminal quiz | `plugin/skills/quiz/` |
| Tracks changed files, validates, encrypts and saves lessons | `plugin/scripts/track.mjs` (PostToolUse hook) |
| Asks for a lesson when enough files changed | `plugin/scripts/stop.mjs` (Stop hook) |
| Format and validator | `plugin/scripts/lib/lesson-pack.mjs` |
| Encryption (shared with the Journey app) | `plugin/scripts/lib/sealed.mjs` |
| HTML page | `plugin/scripts/render-html.mjs` |

Tests: `npm test`.

## Notes

- This is an independent community plugin. It is not made, endorsed or supported by Anthropic. "Claude" and "Claude Code" are trademarks of Anthropic and are used here only to say what the plugin works with.
- Writing a lesson is extra work for Claude, so it uses your Claude usage: for a small task the lesson can take as long as the task itself. Turn automatic lessons off with `auto_trigger`, raise `min_files`, or switch a project off with `.journey-lessons.json`.

## License

MIT
