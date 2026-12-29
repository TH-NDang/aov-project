import { richTextTags } from "./entity-rich-text.ts"

/** A piece of rich text: a markup tag, a run of spaces, or a word the comparison reads. */
type Piece = { kind: "tag" | "space" | "word"; raw: string; key?: string }

const MAX_WORDS = 1500
const EDGE_PUNCTUATION = /^[\s.,;:!?()[\]"'«»“”…]+|[\s.,;:!?()[\]"'«»“”…]+$/gu

/** A word as the comparison reads it: lower case, without the punctuation around it. */
function wordKey(raw: string) {
  const bare = raw.normalize("NFC").toLowerCase().replace(EDGE_PUNCTUATION, "")
  return bare || raw
}

/**
 * Splits rich text into tags, spaces and words. A reference (`<ref=…>name</ref>`) is one word, so a highlight never
 * cuts through a name, and an example table is one tag, as it is never compared.
 */
function pieces(text: string): Piece[] {
  const out: Piece[] = []
  const words = (run: string) => {
    for (const part of run.split(/(\s+)/)) {
      if (!part) continue
      out.push(/^\s+$/.test(part) ? { kind: "space", raw: part } : { kind: "word", raw: part, key: wordKey(part) })
    }
  }
  const tags = richTextTags(text)
  let cursor = 0
  for (let n = 0; n < tags.length; n++) {
    const tag = tags[n]!
    const at = tag.index ?? 0
    if (at < cursor) continue
    words(text.slice(cursor, at))
    const name = tag[0].toLowerCase()
    const closing = name.startsWith("<ref=") ? "</ref>" : name === "<exampletable>" ? "</exampletable>" : null
    const close = closing ? tags.findIndex((other, m) => m > n && other[0].toLowerCase() === closing) : -1
    if (closing && close > n) {
      const end = (tags[close]!.index ?? 0) + tags[close]![0].length
      const raw = text.slice(at, end)
      const label = text.slice(at + tag[0].length, tags[close]!.index ?? 0)
      out.push(closing === "</ref>" ? { kind: "word", raw, key: wordKey(label) } : { kind: "tag", raw })
      cursor = end
      n = close
      continue
    }
    out.push({ kind: "tag", raw: tag[0] })
    cursor = at + tag[0].length
  }
  words(text.slice(cursor))
  return out
}

/** Which words of `next` the longest common run of words with `base` keeps, by their position among the words. */
function kept(base: string[], next: string[]) {
  const n = base.length
  const m = next.length
  const table = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      table[i]![j] = base[i] === next[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!)
  const keep = new Set<number>()
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (base[i] === next[j]) {
      keep.add(j)
      i++
      j++
    } else if (table[i + 1]![j]! >= table[i]![j + 1]!) i++
    else j++
  }
  return { keep, share: table[0]![0]! / Math.max(n, m, 1) }
}

/**
 * Wraps the words of `next` that `base` does not have in `<mark>` tags, for a reader comparing two versions of one
 * text, such as a skill and its enhanced form. A mark never crosses a tag, so the colours and references of the text
 * stay whole. Returns null when the two texts share less than `minShare` of their words: they describe different
 * things, and marking nearly every word would say nothing.
 */
export function markChangedWords(next: string, base: string, minShare = 0.45): string | null {
  const nextPieces = pieces(next)
  const nextWords = nextPieces.filter((piece) => piece.kind === "word").map((piece) => piece.key!)
  const baseWords = pieces(base)
    .filter((piece) => piece.kind === "word")
    .map((piece) => piece.key!)
  if (!nextWords.length || !baseWords.length || nextWords.length > MAX_WORDS || baseWords.length > MAX_WORDS)
    return null
  const { keep, share } = kept(baseWords, nextWords)
  if (share < minShare) return null
  let out = ""
  let open = false
  let pending = ""
  let word = -1
  const close = () => {
    if (open) out += "</mark>"
    open = false
  }
  for (const piece of nextPieces) {
    if (piece.kind === "space") {
      // A space between two changed words stays inside the mark; a line break always ends it.
      if (open && !piece.raw.includes("\n")) pending += piece.raw
      else {
        close()
        out += pending + piece.raw
        pending = ""
      }
      continue
    }
    if (piece.kind === "tag") {
      close()
      out += pending + piece.raw
      pending = ""
      continue
    }
    word++
    if (keep.has(word)) {
      close()
      out += pending + piece.raw
    } else {
      if (!open) out += pending + "<mark>"
      else out += pending
      open = true
      out += piece.raw
    }
    pending = ""
  }
  close()
  return out + pending
}
