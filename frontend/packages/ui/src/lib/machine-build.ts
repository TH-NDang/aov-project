import { itemStatDefinitionByCode } from "./item-description.ts"
import { localeText, wordsIn, type WordPair } from "./locale-text.ts"
import { formatCalendarDate } from "./time-zone.ts"

/**
 * A build made by the machine (ADR-103) and the words for why each item is in it, shared so that Admin, where a build is
 * approved, and the Wiki's hero page explain it alike. The backend sends numbers and identifiers only.
 */

export type MachineDamage = "PHYSICAL" | "MAGICAL"
export type MachinePlace = "LANE" | "JUNGLE" | "SUPPORT"
export type MachineOpponent = "PHYSICAL_DAMAGE" | "MAGICAL_DAMAGE" | "TRUE_DAMAGE" | "TANKS"

/** One item the machine chose. Percentages are whole numbers, `damage` and `toughness` of a ten-second fight. */
export interface MachinePick {
  itemId: string
  /** The version brought the item, so no one has built it yet. */
  fresh: boolean
  ownCount: number
  ownTotal: number
  like: { heroId: string; count: number; total: number }[]
  damage: number
  toughness: number
  /** Item stat codes, or `passive`. */
  sources: string[]
  next: { itemId: string; damage: number | null; toughness: number | null; share: number | null }[]
  rankBefore: number | null
  rankAfter: number | null
}

export interface MachineTrial {
  itemId: string
  replaces: string
  rankBefore: number | null
  rankAfter: number
  damage: number
  toughness: number
}

export interface MachineSwap {
  against: MachineOpponent
  out: string
  in: string
  damage: number
  toughness: number
}

export interface MadeBuild {
  ownBuilds: number
  like: string[]
  /** The build of the version before, worked out the same way; empty for a hero that had none. */
  previous: string[]
  picks: MachinePick[]
  tries: MachineTrial[]
  swaps: MachineSwap[]
}

/** What the Wiki calls an item or a hero, by identifier. */
export interface MachineNames {
  item: (id: string) => string
  hero: (id: string) => string
}

const DAMAGE: Record<MachineDamage, WordPair> = {
  PHYSICAL: ["Vật lý", "Physical"],
  MAGICAL: ["Phép", "Magic"],
}

const PLACES: Record<MachinePlace, WordPair> = {
  LANE: ["Đi đường", "Lane"],
  JUNGLE: ["Đi rừng", "Jungle"],
  SUPPORT: ["Trợ thủ", "Support"],
}

const OPPONENTS: Record<MachineOpponent, WordPair> = {
  PHYSICAL_DAMAGE: ["Địch nhiều sát thương vật lý", "A lot of physical damage"],
  MAGICAL_DAMAGE: ["Địch nhiều sát thương phép", "A lot of magic damage"],
  TRUE_DAMAGE: ["Địch nhiều sát thương chuẩn", "A lot of true damage"],
  TANKS: ["Địch nhiều tướng trâu", "Many tanky heroes"],
}

export const damageWords = (kind: MachineDamage, locale?: string) => wordsIn(locale, DAMAGE[kind])
export const placeWords = (place: MachinePlace, locale?: string) => wordsIn(locale, PLACES[place])
export const opponentWords = (against: MachineOpponent, locale?: string) => wordsIn(locale, OPPONENTS[against])

const SEASON_CODE = /^(\d{4})-s(\d+)$/
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/** The version a build is for, by the code of its patch: the season that opens with it, or its day. */
export function builtVersion(patchCode: string, locale?: string) {
  const season = SEASON_CODE.exec(patchCode)
  if (season) return `S${season[2]} ${season[1]}`
  return ISO_DAY.test(patchCode) ? formatCalendarDate(patchCode, undefined, locale) : patchCode
}

/** What the items changed against the build of the version before, each in the order its build buys them. */
export function buildChange(items: readonly string[], previous: readonly string[]) {
  return {
    added: items.filter((id) => !previous.includes(id)),
    dropped: previous.filter((id) => !items.includes(id)),
  }
}

/** The machine's reasons for an item of the build as it stands; none for one an editor put in. */
export const pickOf = (made: MadeBuild, itemId: string) => made.picks.find((pick) => pick.itemId === itemId)

/** The items to try that still fit: the one they take the place of is in the build and they are not. */
export const openTrials = (items: readonly string[], made: MadeBuild) =>
  made.tries.filter((trial) => items.includes(trial.replaces) && !items.includes(trial.itemId))

/** The swaps that still fit, in the same way. */
export const openSwaps = (items: readonly string[], made: MadeBuild) =>
  made.swaps.filter((swap) => items.includes(swap.out) && !items.includes(swap.in))

/** "+5%", "−3%" or, for no difference, a word. */
export function shiftText(percent: number, locale?: string) {
  if (!percent) return localeText(locale)("như nhau", "the same")
  return `${percent > 0 ? "+" : "−"}${Math.abs(percent)}%`
}

const listed = (words: readonly string[], locale: string | undefined) =>
  new Intl.ListFormat(locale ?? "vi-VN", { type: "conjunction" }).format(words)

/** Under this share of a hero's own builds, similar heroes say more about an item. */
const RARE = 0.6

/** Who builds the item: the hero's own players, heroes with a like kit, or no one yet. */
export function habitText(pick: MachinePick, names: MachineNames, locale?: string) {
  const text = localeText(locale)
  const sentences: string[] = []
  if (pick.fresh) sentences.push(text("Món mới, chưa ai lên.", "A new item nobody has built yet."))
  else if (pick.ownTotal)
    sentences.push(
      text(
        `${pick.ownCount}/${pick.ownTotal} build của tướng này có món này.`,
        `${pick.ownCount} of ${pick.ownTotal} builds of this hero have it.`,
      ),
    )
  else sentences.push(text("Tướng này chưa có build nào để xem.", "This hero has no builds to look at yet."))

  const like = pick.like.filter((use) => use.count > 0)
  if (!pick.fresh && like.length && (!pick.ownTotal || pick.ownCount / pick.ownTotal < RARE)) {
    const uses = like.map((use) => `${names.hero(use.heroId)} ${use.count}/${use.total}`).join(", ")
    sentences.push(text(`Tướng có bộ chiêu giống: ${uses}.`, `Heroes with a similar kit: ${uses}.`))
  }

  if (pick.rankAfter && pick.fresh)
    sentences.push(
      text(
        `Theo con số, nó đứng thứ ${pick.rankAfter} với tướng này.`,
        `By the numbers it ranks ${pick.rankAfter} for this hero.`,
      ),
    )
  else if (pick.rankAfter && pick.rankBefore)
    sentences.push(
      text(
        `Bản này đưa nó từ hạng ${pick.rankBefore} lên hạng ${pick.rankAfter} theo con số.`,
        `By the numbers, this version moves it from rank ${pick.rankBefore} to ${pick.rankAfter}.`,
      ),
    )
  return sentences.join(" ")
}

function sourceName(code: string, locale: string | undefined) {
  if (code === "passive") return localeText(locale)("nội tại", "its passive")
  const stat = itemStatDefinitionByCode(code)
  const name = stat ? localeText(locale)(stat.vi, stat.en) : code.replace(/-/g, " ")
  return locale && !locale.startsWith("vi") ? name : name.toLocaleLowerCase("vi")
}

/** Where most of what the item gives comes from. */
export function sourceText(pick: MachinePick, locale?: string) {
  if (!pick.sources.length) return null
  const names = listed(
    pick.sources.map((code) => sourceName(code, locale)),
    locale,
  )
  return localeText(locale)(`Lợi nhiều nhất từ ${names}.`, `Most of the gain comes from ${names}.`)
}

/** Boots and the like come next by how many take them; fewer than this is not worth telling. */
const TOLD_SHARE = 5
/** How far the numbers may favour the item that came next before the reader is told why it is not the one. */
const FAVOUR = { least: -3, sum: 6 }

/** What came next for the slot, and what would change with it. */
export function runnerText(pick: MachinePick, names: MachineNames, locale?: string) {
  const text = localeText(locale)
  const [next] = pick.next
  if (!next) return null
  const name = names.item(next.itemId)
  if (next.damage === null || next.toughness === null)
    return (next.share ?? 0) >= TOLD_SHARE
      ? text(`Đứng thứ hai: ${name}, ${next.share}% lượt chọn.`, `Next in line: ${name}, ${next.share}% of picks.`)
      : null

  const sentences = [
    text(`Đứng thứ hai: ${name}.`, `Next in line: ${name}.`),
    effectText(next.damage, next.toughness, locale),
  ]
  const favoured =
    Math.min(next.damage, next.toughness) >= FAVOUR.least && next.damage + next.toughness >= FAVOUR.sum && !pick.fresh
  if (favoured)
    sentences.push(
      text(
        "Con số nghiêng về món đó, nhưng thói quen của người chơi giữ lại món này.",
        "The numbers lean towards that one, but players' habit keeps this item.",
      ),
    )
  return sentences.join(" ")
}

/** How a fight changes once one item takes the place of another. */
function effectText(damage: number, toughness: number, locale: string | undefined) {
  const [hit, stand] = [shiftText(damage, locale), shiftText(toughness, locale)]
  return localeText(locale)(
    `Thay vào thì sát thương ${hit}, độ trâu ${stand}.`,
    `In its place: damage ${hit}, toughness ${stand}.`,
  )
}

export function trialText(trial: MachineTrial, names: MachineNames, locale?: string) {
  const text = localeText(locale)
  const rank = trial.rankBefore
    ? text(
        `Từ hạng ${trial.rankBefore} lên hạng ${trial.rankAfter} theo con số.`,
        `Up from rank ${trial.rankBefore} to ${trial.rankAfter} by the numbers.`,
      )
    : text(`Hạng ${trial.rankAfter} theo con số.`, `Rank ${trial.rankAfter} by the numbers.`)
  const [hit, stand] = [shiftText(trial.damage, locale), shiftText(trial.toughness, locale)]
  const replaced = names.item(trial.replaces)
  return `${rank} ${text(
    `Thay ${replaced}: sát thương ${hit}, độ trâu ${stand}.`,
    `For ${replaced}: damage ${hit}, toughness ${stand}.`,
  )}`
}

export function swapText(swap: MachineSwap, names: MachineNames, locale?: string) {
  const [hit, stand] = [shiftText(swap.damage, locale), shiftText(swap.toughness, locale)]
  const [out, into] = [names.item(swap.out), names.item(swap.in)]
  return localeText(locale)(
    `Thay ${out} bằng ${into}: sát thương ${hit}, độ trâu ${stand}.`,
    `${into} for ${out}: damage ${hit}, toughness ${stand}.`,
  )
}

/** What sets the build apart from the one before, in a sentence. */
export function changeText(items: readonly string[], made: MadeBuild, names: MachineNames, locale?: string) {
  const text = localeText(locale)
  if (!made.previous.length) {
    const like = made.like.map(names.hero).join(", ")
    return text(
      `Tướng mới, chưa có build cũ. Máy dựa vào các tướng có bộ chiêu giống: ${like}.`,
      `A new hero without earlier builds, worked out from heroes with a similar kit: ${like}.`,
    )
  }
  const { added, dropped } = buildChange(items, made.previous)
  if (!added.length) return text("Giữ các món của bản trước.", "The same items as in the version before.")
  const [into, out] = [added.map(names.item).join(", "), dropped.map(names.item).join(", ")]
  return text(`So với bản trước: thêm ${into}, bỏ ${out}.`, `Against the version before: ${into} in, ${out} out.`)
}
