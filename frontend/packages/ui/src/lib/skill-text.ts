import { richTextTags } from "./entity-rich-text.ts"

/** One idea of an ability's text: its rich text, and the words that name it when the game writes some before a colon. */
export interface SkillTextLine {
  lead: string | null
  text: string
  /** Says when the ability does more, or what to mind, rather than what it does. */
  detail: boolean
}

/** A run of words with the tags open around it, outermost first. A tag is an object, so two alike never merge. */
type Tag = { open: string; close: string }
type Span = { text: string; tags: readonly Tag[] }

/** Blocks lay themselves out, so a text that has any is read as it was written. */
const BLOCKS = new Set(["note", "info", "example", "exampletable"])
const BOLD: Tag = { open: "<b>", close: "</b>" }
const QUIET: Tag = { open: "<muted>", close: "</muted>" }

/** The game often writes a word right against the percentage ahead of it. Chinese and Thai mean to, other languages not. */
const STUCK_PERCENT = /%(?=\p{Script=Latin})/gu
const WORD_AHEAD = /^\p{Script=Latin}/u

/** The words of rich text with the tags around each, or null when a tag is left open or lays out a block. */
function spansOf(source: string): Span[] | null {
  const spans: Span[] = []
  let tags: readonly Tag[] = []
  let cursor = 0
  const add = (raw: string) => {
    if (!raw) return
    const text = (spans.at(-1)?.text.endsWith("%") ? raw.replace(WORD_AHEAD, " $&") : raw).replace(STUCK_PERCENT, "% ")
    spans.push({ text, tags })
  }
  for (const { 0: raw, index } of richTextTags(source, { marks: true })) {
    add(source.slice(cursor, index))
    cursor = index + raw.length
    const name = raw.match(/[a-z]+/i)![0].toLowerCase()
    if (BLOCKS.has(name)) return null
    if (!raw.startsWith("</")) tags = [...tags, { open: raw, close: `</${name}>` }]
    else if (tags.at(-1)?.close === raw.toLowerCase()) tags = tags.slice(0, -1)
    else return null
  }
  add(source.slice(cursor))
  return tags.length ? null : spans
}

const wordsOf = (spans: readonly Span[]) => spans.map((span) => span.text).join("")

/** The spans between two places of the words, each cut to what lies between them. */
function between(spans: readonly Span[], from: number, to: number): Span[] {
  let at = 0
  return spans.flatMap((span) => {
    const text = span.text.slice(Math.max(0, from - at), Math.max(0, to - at))
    at += span.text.length
    return text ? [{ ...span, text }] : []
  })
}

function write(spans: readonly Span[]) {
  let out = ""
  let open: readonly Tag[] = []
  const turnTo = (tags: readonly Tag[]) => {
    let shared = 0
    while (shared < open.length && open[shared] === tags[shared]) shared++
    for (const tag of open.slice(shared).reverse()) out += tag.close
    for (const tag of tags.slice(shared)) out += tag.open
    open = tags
  }
  for (const { text, tags } of spans) {
    turnTo(tags)
    out += text
  }
  turnTo([])
  return out
}

type Range = readonly [from: number, to: number]
const rangesOf = (words: string, pattern: RegExp): Range[] =>
  Array.from(words.matchAll(pattern), (match) => [match.index, match.index + match[0].length] as const)
const within = (at: number, ranges: readonly Range[]) => ranges.some(([from, to]) => at > from && at < to)

const BRACKETS = /\((?:[^()\n]|\([^()\n]*\))*\)|（(?:[^（）\n]|（[^（）\n]*）)*）/gu
/**
 * Where an idea ends: a line break, or the end of a sentence with another after it, even when the space between the two
 * is missing. A point inside a number ends nothing.
 */
const BREAKS = /\s*\n\s*|(?<=[.!?…])\s+(?=\S)|(?<=[^\s\d.][.!?])(?=\p{Lu})|(?<=[。！？])(?=\S)/gu
const LIST_DASH = /^\s*(?:[-–•]\s+)?/u
const LEAD = /^([^:：,，.。;；()（）]{1,48})(?::\s+|：\s*)(?=\S)/u
const LEAD_WORDS = 7
/** Chinese writes no space between words, so its names are told from sentences by their letters. */
const LEAD_HAN = 12
const isName = (lead: string) =>
  lead.trim().split(/\s+/).length <= LEAD_WORDS && (lead.match(/\p{Script=Han}/gu)?.length ?? 0) <= LEAD_HAN
// vi-only: words matched in the game's text, never shown.
/** How a sentence on a condition, an exception or an extra begins. Chinese and Thai have no space after such a word. */
const DETAIL =
  /^(?:[(（]|若|當|如果|此外|另外|優先|注意|特別|對於|僅|只|最多|此技能|該技能|此效果|該效果|[^，。]{0,6}期間，|หาก|ถ้า|เมื่อ|ขณะ|ระหว่าง|นอกจากนี้|หมายเหตุ|เฉพาะ|สูงสุด|สกิลนี้|เอฟเฟกต์นี้|(?:nếu|khi|ngoài ra|ưu tiên|lưu ý|đặc biệt|đối với|chỉ|tối đa|chiêu này|chiêu thức này|hiệu ứng này|(?:trong|suốt) (?:thời gian|lúc|khi|quá trình)|if|when|while|also|in addition|additionally|prioritizes|this ability|this effect|only|note|up to|against|during|jika|bila|saat|ketika|selain itu|catatan|khusus|terhadap|hanya|maksimal|selama|skill ini|efek ini)(?![\p{L}]))/iu
// vi-only: words matched in the game's text, never shown.
/** The damage an ability is for, as a figure and its kind; Thai names the kind first. */
const DAMAGE =
  /\d.*(?:sát thương (?:vật lý|phép|chuẩn)|(?:physical|magic|true) damage|(?:物理|魔法|真實)傷害)|ความเสียหาย(?:กายภาพ|เวท|จริง).*\d/isu
// vi-only: words matched in the game's text, never shown.
const PASSIVE_LEAD = /^(?:nội tại|passive|被動|ติดตัว|pasif)$/iu

/**
 * An ability's text, one idea a line, in the words of the game: nothing is reworded or moved. A space the game forgot
 * after a percentage is put back; left out are only a list's own dashes and, at the head of a passive, the word "passive"
 * again. Null when the text lays itself out in blocks.
 */
export function skillTextLines(description: string | null | undefined, kind?: string | null): SkillTextLine[] | null {
  const spans = spansOf((description ?? "").replace(/\r/g, ""))
  if (!spans) return null
  const words = wordsOf(spans)
  const brackets = rangesOf(words, BRACKETS)
  const breaks = rangesOf(words, BREAKS).filter(([at]) => !within(at, brackets))

  const lines: SkillTextLine[] = []
  let struck = false
  let from = 0
  for (const [end, next] of [...breaks, [words.length, words.length] as const]) {
    const piece = words.slice(from, end).trimEnd()
    let start = from + piece.match(LIST_DASH)![0].length
    const stop = from + piece.length
    from = next
    if (start >= stop) continue
    const found = words.slice(start, stop).match(LEAD)
    const named = found && isName(found[1]!)
    const lead = named && !(kind === "PASSIVE" && !lines.length && PASSIVE_LEAD.test(found[1]!.trim()))
    const leadText = lead ? write(between(spans, start, start + found[1]!.length)) : null
    if (named) start += found[0].length
    // What the ability does comes first, and the first damage it deals counts as that wherever it stands. From the first
    // condition or named part on, the rest adds to it.
    const said = words.slice(start, stop)
    const strikes: boolean = !struck && DAMAGE.test(said)
    struck ||= strikes
    const detail = lines.length > 0 && (!!lead || (!strikes && (lines.at(-1)!.detail || DETAIL.test(said))))
    lines.push({ lead: leadText, text: write(between(spans, start, stop)), detail })
  }
  // Parts named one beside another, such as a melee and a ranged version, weigh the same.
  return lines[0]?.lead && lines[1]?.lead ? lines.map((line) => ({ ...line, detail: false })) : lines
}

// vi-only: units matched in the game's text, never shown.
/**
 * A number with its unit, or a run of them by rank or by hero level, such as 3/4/5 seconds. Chinese and Thai write their
 * words right against it.
 */
const FIGURE =
  /(?<!(?![\p{Script=Han}\p{Script=Thai}])[\p{L}\d./])[+−-]?\d+(?:\.\d+)?(?:%?[~–/-]\d+(?:\.\d+)?)*(?:%|秒|分鐘|公尺|\sวินาที|\sนาที|\sม\.|(?:m|\s(?:giây|phút|seconds?|minutes?|detik|menit))(?!\p{L})|(?!(?![\p{Script=Han}\p{Script=Thai}])[\p{L}\d/%])(?![\d/%]))/gu
// vi-only: words matched in the game's text, never shown.
/** A number after one of these names a thing, such as the first ability or the second stage; it measures nothing. */
const ORDINAL =
  /(?:(?:chiêu|đoạn|lần|cấp|thứ|dạng|nội tại|ability|abilities|stage|level|rank|phase|passive|skill|tahap|fase|pasif)\s+|(?:技能|第|階段|等級|被動|สกิล|ครั้งที่|ขั้นที่|เลเวล|ระดับ)\s*)(?:\d+\s*(?:[,、]|và|and|&|hoặc|or|與|和|或|และ|หรือ|dan|atau)\s*)*$/iu
/** A bracket that adds to the figure ahead of it, such as a scaling, belongs to that figure. */
const ADDS = /^[(（]\s*[+\d]/u

/**
 * A line with its figures brought forward and its brackets kept quiet. Colours stay as the game gave them; a bracket that
 * is coloured or adds to a figure is not quiet.
 */
export function skillRichLine(line: string) {
  const spans = spansOf(line)
  if (!spans) return line
  const words = wordsOf(spans)
  const brackets = rangesOf(words, BRACKETS)
  const quiet = brackets.filter(
    ([from, to]) => !ADDS.test(words.slice(from)) && between(spans, from, to).some((span) => !span.tags.length),
  )
  const figures = rangesOf(words, FIGURE).filter(
    ([from]) => !within(from, brackets) && !ORDINAL.test(words.slice(0, from)),
  )
  const covers = (ranges: readonly Range[], at: number) => ranges.some(([from, to]) => at >= from && at < to)
  const edges = [0, words.length, ...[...quiet, ...figures].flat()].sort((a, b) => a - b)
  return write(
    edges.slice(1).flatMap((to, n) => {
      const from = edges[n]!
      const outside = covers(quiet, from) ? [QUIET] : []
      const inside = covers(figures, from) ? [BOLD] : []
      return between(spans, from, to).map((span) => ({ ...span, tags: [...outside, ...span.tags, ...inside] }))
    }),
  )
}
