import { parseChangeSummary } from "./wiki-change-format.ts"

/** Whether a change leaves the entry stronger for whoever buys it, weaker, or neither. */
export type ChangeEffect = "up" | "down" | "even"

/**
 * One sentence of an armory entry's change note, read into what it changes, so the page can draw a stat as its old and
 * new value, a gained or lost stat as a signed amount, the recipe as its parts, and a passive by its name.
 */
export type ItemChangeLine =
  | { kind: "stat"; label: string; before: string; after: string; effect: ChangeEffect; text: string }
  | { kind: "gain" | "loss"; label: string; amount: string; effect: ChangeEffect; text: string }
  | { kind: "recipe"; parts: string[]; text: string }
  | {
      kind: "passive"
      change: "added" | "removed" | "changed"
      name: string | null
      detail: string | null
      text: string
    }
  | { kind: "note"; text: string }

const NUMBER = /^[+−-]?\d+(?:[.,]\d+)?\s*(?:%|giây|s|seconds?)?$/i
const AMOUNT = String.raw`[+−-]?\d+(?:[.,]\d+)?%?`
// vi-only: matches the words of the notes themselves, written in either language
const GAIN = new RegExp(String.raw`^(?:Thêm|Adds?)\s+(${AMOUNT})\s+(.+)$`, "i")
// vi-only: matches the words of the notes themselves, written in either language
const LOSS = new RegExp(String.raw`^(?:Bỏ|Removes?)\s+(${AMOUNT})\s+(.+)$`, "i")
const RECIPE = /^(?:Công thức|Recipe):\s*(.+)$/i
const PASSIVE_ADDED = /^(?:Thêm nội tại|Adds? passive|New passive)\s+([^:]+?)(?::\s*(.+))?$/i
const PASSIVE_NEW = /^(?:Nội tại mới|New passive):\s*(.+)$/i
const PASSIVE_REMOVED = /^(?:Bỏ nội tại|Removes? passive)\s+(.+)$/i
const PASSIVE_CHANGED = /^(?:Nội tại|Passive):\s*(.+)$/i
const LABELLED = /^([^:]{1,40}):\s*(.+?)\s*→\s*(.+)$/

/** A lower price or a shorter wait is the better side; every other number is better higher. */
function lowerIsBetter(label: string) {
  return (
    /^(?:giá|price|cost)$/i.test(label) ||
    (/^(?:hồi chiêu|thời gian hồi|cooldown)/i.test(label) && !/^cooldown (?:speed|reduction)/i.test(label))
  )
}

function numberOf(value: string) {
  const match = /^([+−-]?)(\d+(?:[.,]\d+)?)/.exec(value.trim())
  if (!match) return Number.NaN
  const size = Number(match[2].replace(",", "."))
  return match[1] ? -size : size
}

function compare(label: string, before: string, after: string): ChangeEffect {
  const [from, to] = [numberOf(before), numberOf(after)]
  if (Number.isNaN(from) || Number.isNaN(to) || from === to) return "even"
  return to > from !== lowerIsBetter(label) ? "up" : "down"
}

/** The sentences of a note: one per line, and on a line, one per full stop that a capital letter or digit follows. */
function sentences(summary: string) {
  return summary
    .split("\n")
    .flatMap((line) => line.split(/(?<=[.!?])\s+(?=[\p{Lu}\d])/u))
    .map((part) => part.trim().replace(/\.$/, "").trim())
    .filter(Boolean)
}

export function itemChangeLine(text: string): ItemChangeLine {
  let match = PASSIVE_NEW.exec(text)
  if (match) return { kind: "passive", change: "added", name: null, detail: match[1], text }
  match = PASSIVE_ADDED.exec(text)
  if (match) return { kind: "passive", change: "added", name: match[1].trim(), detail: match[2] ?? null, text }
  match = PASSIVE_REMOVED.exec(text)
  if (match) return { kind: "passive", change: "removed", name: match[1].trim(), detail: null, text }
  match = GAIN.exec(text)
  if (match) {
    const label = match[2].trim()
    return { kind: "gain", label, amount: match[1], effect: lowerIsBetter(label) ? "down" : "up", text }
  }
  match = LOSS.exec(text)
  if (match) {
    const label = match[2].trim()
    return { kind: "loss", label, amount: match[1], effect: lowerIsBetter(label) ? "up" : "down", text }
  }
  match = RECIPE.exec(text)
  if (match) return { kind: "recipe", parts: match[1].split(/\s+\+\s+/).map((part) => part.trim()), text }
  match = PASSIVE_CHANGED.exec(text)
  if (match) return { kind: "passive", change: "changed", name: null, detail: match[1], text }
  match = LABELLED.exec(text)
  if (match && NUMBER.test(match[2]) && NUMBER.test(match[3])) {
    const label = match[1].trim()
    return { kind: "stat", label, before: match[2], after: match[3], effect: compare(label, match[2], match[3]), text }
  }
  return { kind: "note", text }
}

/** An armory entry's change note as lines; the source link and an editor's remark are left out, as on every note. */
export function itemChangeLines(summary: string | null | undefined): ItemChangeLine[] {
  return sentences(parseChangeSummary(summary).text).map(itemChangeLine)
}
