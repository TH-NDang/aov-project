import { formatGameNumber } from "./game-number.ts"
import { localeText } from "./locale-text.ts"
import type { SpellContent } from "./warehouse-content.ts"

type SpellCharges = Pick<SpellContent, "maxCharges" | "chargeRechargeSeconds">

/**
 * A cooldown as the game writes it, in seconds; from a minute up, the minutes follow after an "about" sign, so a long
 * wait reads at a glance: ninety seconds also reads as about 1.5 minutes.
 */
export function spellCooldownText(seconds: number | null | undefined, locale: string) {
  const say = localeText(locale)
  if (seconds == null) return say("Chưa rõ hồi chiêu", "Cooldown unknown")
  const exact = say(`${formatGameNumber(seconds)} giây`, `${formatGameNumber(seconds)} s`)
  if (seconds < 60) return exact
  const minutes = formatGameNumber(seconds / 60, 1)
  return `${exact} ≈ ${say(`${minutes} phút`, `${minutes} min`)}`
}

/** A cooldown written before the text, as older entries copied it from the game, or after it, as the house style asks. */
function withoutCooldown(text: string, seconds: number | null | undefined) {
  if (seconds == null) return text
  const amount = String(seconds).replace(".", "\\.")
  const opened = text.replace(
    new RegExp(`(^|[.!?]\\s+)${amount}(?:\\s*giây hồi chiêu|-second cooldown)\\s*:\\s*(\\S)`, "iu"),
    (_, before, first) => {
      return `${before}${first.toLocaleUpperCase("vi")}`
    },
  )
  return opened.replace(
    new RegExp(
      `\\s*(?:hồi chiêu|cooldown|冷卻時間|คูลดาวน์)\\s*[:：]\\s*${amount}\\s*(?:giây|seconds|s|detik|秒|วินาที)[.。]?\\s*$`,
      "iu",
    ),
    "",
  )
}

/** The sentence on how a talent keeps its charges, dropped only when it says the very numbers the entry records. */
function withoutCharges(text: string, content: SpellCharges) {
  const { chargeRechargeSeconds: seconds, maxCharges } = content
  if (!spellKeepsCharges(content) || seconds == null) return text
  const sentences = [
    `Mỗi ${seconds} giây dự trữ 1 lần, tối đa dự trữ ${maxCharges} lần`,
    `Stores a charge every ${seconds} seconds, up to ${maxCharges} charges`,
    `每${seconds}秒累積1次，最多累積${maxCharges}次`,
    `สะสมได้ 1 ครั้งทุก ${seconds} วินาที สูงสุด ${maxCharges} ครั้ง`,
    `Mengisi 1 kali setiap ${seconds} detik, maksimal ${maxCharges} kali`,
  ]
  // Thai ends a sentence without a mark, so there the end of the line is the end.
  return text.replace(new RegExp(`\\s*(?:${sentences.join("|")})(?:[.。]|(?=\\n|$))`, "iu"), "")
}

/**
 * What the talent does, one effect a line, as its text is written. The cooldown and the charges are left out: every
 * place that lists the effects states them beside the clock and the pips. A line break inside a sentence, left by text
 * copied from a narrow screenshot, does not start a new effect; Thai has no capitals or full stops, so there every line
 * is one.
 */
export function spellEffectLines(
  description: string | null | undefined,
  content: SpellCharges & Pick<SpellContent, "cooldownSeconds">,
) {
  const text = withoutCooldown(withoutCharges((description ?? "").trim(), content), content.cooldownSeconds)
  return text
    .split(/\n\s*\n|(?<=[.!?。])[^\S\n]*\n|\n(?=\s*[\p{Lu}\p{Lo}])/u)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
}

export type SpellTextPart = { kind: "text" | "figure" | "aside"; text: string }

// A number inside a word or a code, such as the season S1/2026, is not a figure of the effect. Chinese and Thai write a
// number straight against the words, so only letters of a cased script around it make it a part of a word.
const FIGURE_OR_ASIDE =
  /(\([^()]*\)|（[^（）]*）)|(?<![\p{Lu}\p{Ll}\d./])[+−-]?\d+(?:\.\d+)?%?(?:[–-]\d+(?:\.\d+)?%?)?(?:m|秒|\s(?:giây|phút|seconds?|s|detik|วินาที))?(?![\p{Lu}\p{Ll}\d/])/gu

/** A line of an effect told apart into its figures (with their unit), what it adds in brackets and the words between. */
export function spellTextParts(line: string): SpellTextPart[] {
  const parts: SpellTextPart[] = []
  let at = 0
  for (const match of line.matchAll(FIGURE_OR_ASIDE)) {
    if (match.index > at) parts.push({ kind: "text", text: line.slice(at, match.index) })
    parts.push({ kind: match[1] ? "aside" : "figure", text: match[0] })
    at = match.index + match[0].length
  }
  if (at < line.length) parts.push({ kind: "text", text: line.slice(at) })
  return parts
}

/** The same emphasis as rich text, for a line whose names are linked; the links and tags it holds stay as they are. */
export function spellRichLine(line: string) {
  return line
    .split(/(<ref=[^>]*>[^<]*<\/ref>|<[^>]*>)/)
    .map((piece, index) =>
      index % 2
        ? piece
        : spellTextParts(piece)
            .map(({ kind, text }) =>
              kind === "figure" ? `<b>${text}</b>` : kind === "aside" ? `<muted>${text}</muted>` : text,
            )
            .join(""),
    )
    .join("")
}

/**
 * Whether a talent keeps several charges, as Punish does: it can be cast again after its short cooldown while a charge
 * is left, and each charge it spends comes back on its own, more slowly.
 */
export function spellKeepsCharges(content: SpellCharges) {
  return (content.maxCharges ?? 0) > 1
}

/** How many charges a talent keeps and how often one comes back, such as two charges with one back every 45 seconds. */
export function spellChargesText(content: SpellCharges, locale: string) {
  if (!spellKeepsCharges(content)) return null
  const say = localeText(locale)
  const holds = say(`Tích trữ ${content.maxCharges} lần`, `Holds ${content.maxCharges} charges`)
  const recharge = content.chargeRechargeSeconds
  return recharge
    ? `${holds}, ${say(`mỗi lần hồi ${formatGameNumber(recharge)} giây`, `one back every ${formatGameNumber(recharge)} s`)}`
    : holds
}
