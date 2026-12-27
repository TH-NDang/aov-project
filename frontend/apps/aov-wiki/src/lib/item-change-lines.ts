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

const NUMBER = /^[+−-]?\d+(?:[.,]\d+)?\s*(?:%|giây|s|seconds?|秒|วินาที|detik)?$/i
const AMOUNT = String.raw`(?<amount>[+−-]?\d+(?:[.,]\d+)?%?)`
const LABEL = String.raw`(?<label>[^:：]{1,40}?)`

/** The ways the notes of every language word one thing; the first that fits gives its parts by name. */
const ways = (...patterns: string[]) => patterns.map((pattern) => new RegExp(`^${pattern}$`, "i"))

// vi-only: matches the words of the notes themselves, in the languages they are written in
const GAIN = ways(
  String.raw`(?:Thêm|Adds?|Menambah)\s+${AMOUNT}\s+(?<label>.+)`,
  String.raw`新增${AMOUNT}${LABEL}`,
  String.raw`เพิ่ม\s*(?:ค่า)?${LABEL}\s+${AMOUNT}`,
)
// vi-only: matches the words of the notes themselves, in the languages they are written in
const LOSS = ways(
  String.raw`(?:Bỏ|Removes?|Menghapus)\s+${AMOUNT}\s+(?<label>.+)`,
  String.raw`移除${AMOUNT}${LABEL}`,
  // A stat whose name holds a number, as HP every five seconds, comes before its amount.
  String.raw`移除${LABEL}${AMOUNT}點`,
  String.raw`ตัด\s*(?:ค่า)?${LABEL}\s+${AMOUNT}\s+ออก`,
)
// vi-only: matches the words of the notes themselves, in the languages they are written in
const RECIPE = ways(String.raw`(?:(?:Công thức|Recipe|สูตรผสม|Resep):|合成：)\s*(?<parts>.+)`)
/** A price that is told in a sentence, the way the notes in Chinese, Thai and Indonesian write it. */
const PRICE = ways(
  String.raw`(?<label>售價)從(?<before>\d+)變為(?<after>\d+)`,
  String.raw`(?<label>ราคา)เปลี่ยนจาก\s+(?<before>\d+)\s+เป็น\s+(?<after>\d+)`,
  String.raw`(?<label>Harga)\s+berubah dari\s+(?<before>\d+)\s+menjadi\s+(?<after>\d+)`,
)
const PASSIVE_ADDED = ways(
  // vi-only: matches the words of the notes themselves, in the languages they are written in
  String.raw`(?:(?:Nội tại mới|New passive|เพิ่มติดตัวใหม่|Passive baru):|新增被動：)\s*(?<detail>.+)`,
  // vi-only: matches the words of the notes themselves, in the languages they are written in
  String.raw`(?:Thêm nội tại|Adds? passive|New passive)\s+(?<name>[^:]+?)(?::\s*(?<detail>.+))?`,
)
const PASSIVE_REMOVED = ways(
  // vi-only: matches the words of the notes themselves, in the languages they are written in
  String.raw`(?:(?:Bỏ nội tại|Removes? passive|Menghapus Passive)\s+|移除被動：)(?<name>.+)`,
  String.raw`移除被動「(?<name>.+)」`,
  String.raw`ตัดติดตัว\s+(?<name>.+?)\s+ออก`,
  String.raw`Passive\s+(?<name>.+?)\s+dihapus`,
)
// vi-only: matches the words of the notes themselves, in the languages they are written in
const PASSIVE_CHANGED = ways(String.raw`(?:(?:Nội tại|Passive|ติดตัว):|被動：)\s*(?<detail>.+)`)
const LABELLED = /^([^:]{1,40}):\s*(.+?)\s*→\s*(.+)$/

/** A lower price or a shorter wait is the better side; every other number is better higher. */
function lowerIsBetter(label: string) {
  return (
    /^(?:giá|price|cost|售價|ราคา|harga)$/i.test(label) ||
    (/^(?:hồi chiêu|thời gian hồi|cooldown|冷卻時間|คูลดาวน์)/i.test(label) &&
      !/^cooldown (?:speed|reduction)/i.test(label))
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
    .map((part) =>
      part
        .trim()
        .replace(/[.。]$/, "")
        .trim(),
    )
    .filter(Boolean)
}

/** The named parts of the first way that words the text; null when none does. */
function partsOf(text: string, patterns: readonly RegExp[]) {
  for (const pattern of patterns) {
    const groups = pattern.exec(text)?.groups
    if (groups) return groups
  }
  return null
}

export function itemChangeLine(text: string): ItemChangeLine {
  const added = partsOf(text, PASSIVE_ADDED)
  if (added)
    return { kind: "passive", change: "added", name: added.name?.trim() ?? null, detail: added.detail ?? null, text }
  const removed = partsOf(text, PASSIVE_REMOVED)
  if (removed) return { kind: "passive", change: "removed", name: removed.name!.trim(), detail: null, text }
  const gain = partsOf(text, GAIN)
  if (gain) {
    const label = gain.label!.trim()
    return { kind: "gain", label, amount: gain.amount!, effect: lowerIsBetter(label) ? "down" : "up", text }
  }
  const loss = partsOf(text, LOSS)
  if (loss) {
    const label = loss.label!.trim()
    return { kind: "loss", label, amount: loss.amount!, effect: lowerIsBetter(label) ? "up" : "down", text }
  }
  const recipe = partsOf(text, RECIPE)
  if (recipe) return { kind: "recipe", parts: recipe.parts!.split(/\s+\+\s+/).map((part) => part.trim()), text }
  const changed = partsOf(text, PASSIVE_CHANGED)
  if (changed) return { kind: "passive", change: "changed", name: null, detail: changed.detail!, text }
  const price = partsOf(text, PRICE)
  if (price) return statLine(price.label!, price.before!, price.after!, text)
  const match = LABELLED.exec(text)
  if (match && NUMBER.test(match[2]) && NUMBER.test(match[3]))
    return statLine(match[1].trim(), match[2], match[3], text)
  return { kind: "note", text }
}

function statLine(label: string, before: string, after: string, text: string): ItemChangeLine {
  return { kind: "stat", label, before, after, effect: compare(label, before, after), text }
}

/** An armory entry's change note as lines; the source link and an editor's remark are left out, as on every note. */
export function itemChangeLines(summary: string | null | undefined): ItemChangeLine[] {
  return sentences(parseChangeSummary(summary).text).map(itemChangeLine)
}
