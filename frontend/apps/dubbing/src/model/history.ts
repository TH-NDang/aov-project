import type { Step } from "./edits"

export type History = { past: Step[]; future: Step[]; at: number }

export const NO_HISTORY: History = { past: [], future: [], at: 0 }

const JOINED_WITHIN = 1500
const KEPT = 200

/** Adds a step. A run of steps with one key in quick succession becomes a single one to take back. */
export function remember(history: History, step: Step, now: number): History {
  const last = history.past.at(-1)
  if (step.key && last?.key === step.key && now - history.at < JOINED_WITHIN) {
    return { past: [...history.past.slice(0, -1), { ...step, back: last.back }], future: [], at: now }
  }
  return { past: [...history.past, step].slice(-KEPT), future: [], at: now }
}

/** What to do to go one step back, and the history after it. */
export function stepBack(history: History) {
  const step = history.past.at(-1)
  if (!step) return null
  return { edits: step.back, history: { past: history.past.slice(0, -1), future: [step, ...history.future], at: 0 } }
}

export function stepForth(history: History) {
  const [step, ...future] = history.future
  if (!step) return null
  return { edits: step.forth, history: { past: [...history.past, step], future, at: 0 } }
}
