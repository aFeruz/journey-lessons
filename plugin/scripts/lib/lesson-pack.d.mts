// Types for lesson-pack.mjs (Journey lesson pack format v1).

export type Language = 'uz' | 'ru' | 'en'
export type ItemKind = 'QUIZ' | 'ORDER' | 'SCENARIO' | 'BUG'
export type Category = 'WHY' | 'PROBLEM' | 'VERIFY' | 'WHAT_IF' | 'CONCEPT'
export type Level = 'junior' | 'middle' | 'senior'
export type TimelineType = 'DECISION' | 'PROBLEM' | 'VERIFY' | 'STEP'

export type Source = { label: string; url: string }

export type TimelineEntry = {
  type: TimelineType
  title: string
  body: string
  symptom?: string
  cause?: string
  fix?: string
  evidence?: string
}

export type Topic = {
  key: string
  title: string
  summary: string
  explanation: string
  related?: string[]
  sources?: Source[]
}

type ItemBase = {
  slug: string
  topic: string
  category: Category
  level: Level
  title: string
  evidence?: string
  sources?: Source[]
}

export type QuizItem = ItemBase & {
  kind: 'QUIZ'
  question: string
  questionLocal?: string
  code?: string
  lang?: string
  options: string[]
  answer: string
  explanation: string
}

export type OrderItem = ItemBase & {
  kind: 'ORDER'
  question: string
  questionLocal?: string
  sequence: string[]
  explanation: string
}

export type ScenarioStep = { title: string; prompt: string; answer: string }

export type ScenarioItem = ItemBase & {
  kind: 'SCENARIO'
  context: string
  steps: ScenarioStep[]
  takeaways?: string[]
}

/** "Where is the bug?": code as it was before the fix; the user finds the bug, then sees the lines, the reason and the fix. */
export type BugItem = ItemBase & {
  kind: 'BUG'
  context?: string
  code: string
  lang?: string
  /** 1-based line numbers inside `code` */
  bugLines: number[]
  answer: string
  hint?: string
  fixedCode?: string
  explanation: string
}

export type LessonItem = QuizItem | OrderItem | ScenarioItem | BugItem

export type Word = { term: string; translation: string; example?: string }

export type StarPart = 'situation' | 'task' | 'action' | 'result'
export type InterviewQuestion = { question: string; answer: string; note?: string }
/** How to tell this work in a job interview: a STAR story in simple English and follow-up questions. */
export type Interview = {
  star: Record<StarPart, string>
  storyLocal?: string
  questions: InterviewQuestion[]
}

export type LessonPack = {
  format: 'journey-lesson-pack'
  version: 1
  language: Language
  id: string
  revision: number
  createdAt: string
  updatedAt: string
  generator?: string
  project: { name: string; stack?: string[] }
  task: { title: string; request?: string; summary: string }
  timeline?: TimelineEntry[]
  topics: Topic[]
  items: LessonItem[]
  words?: Word[]
  interview?: Interview
}

export type LessonPackMeta = Omit<LessonPack, 'items'> & { itemSlugs: string[] }

export type ValidationResult =
  | { ok: true; errors: string[]; warnings: string[]; pack: LessonPack }
  | { ok: false; errors: string[]; warnings: string[]; pack: null }

export const FORMAT: 'journey-lesson-pack'
export const VERSION: 1
export const LANGUAGES: readonly Language[]
export const KINDS: readonly ItemKind[]
export const CATEGORIES: readonly Category[]
export const LEVELS: readonly Level[]
export const TIMELINE_TYPES: readonly TimelineType[]
export const STAR_PARTS: readonly StarPart[]
export const LIMITS: {
  readonly packId: number
  readonly slug: number
  readonly topicKey: number
  readonly topics: readonly [number, number]
  readonly items: readonly [number, number]
  readonly timeline: readonly [number, number]
  readonly words: readonly [number, number]
  readonly options: number
  readonly sequence: readonly [number, number]
  readonly steps: readonly [number, number]
  readonly takeaways: readonly [number, number]
  readonly related: number
  readonly sources: number
  readonly stack: number
  readonly bugLines: readonly [number, number]
  readonly interviewQuestions: readonly [number, number]
  readonly metaBytes: number
  readonly itemBytes: number
  readonly packBytes: number
}

export function byteSize(v: unknown): number
export function parsePack(text: string): ValidationResult
export function validatePack(input: unknown): ValidationResult
export function splitPack(pack: LessonPack): { meta: LessonPackMeta; items: LessonItem[] }
export function packStats(pack: LessonPack): {
  topics: number
  items: number
  byKind: Record<string, number>
  byCategory: Record<string, number>
}
export function scanSecrets(text: string): { kind: string; sample: string }[]
export function uzTextFields(pack: unknown): string[]
