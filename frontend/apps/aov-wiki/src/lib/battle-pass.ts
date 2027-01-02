import { dateFormat } from "@aov/ui/lib/date-format"
import { isVietnameseLocale, marketName, wordsIn } from "@aov/ui/lib/locale-text"
import type { LibraryVideo } from "@aov/ui/lib/video-library"
import type { PassMarket, PassSeasonRow } from "./battle-pass-seasons"

/**
 * The battle passes (so su menh) of Lien Quan Mobile, read from what the Wiki already has: the official channels'
 * videos, whose titles name a pass by its number ("SO SU MENH 95: <theme>", "SSM 91 - APL 2026"), the skins, whose
 * game label names the pass that gave them (badge so-su-menh-95-vn-1), and the season lists (`battle-pass-seasons.ts`)
 * that give each pass's days and rewards by level. A pass the lists do not have yet appears once the channel posts its
 * first video.
 */

/** The words the official channels write a battle pass with in titles, to search their videos by: in full and in short. */
// vi-only: words matched in Vietnamese video titles
export const BATTLE_PASS_WORDS: readonly string[] = ["sổ sứ mệnh", "ssm"]

/** What a video of a pass shows, as the official channel's titles say it. */
export type PassVideoKind = "film" | "trailer" | "effects" | "rewards" | "story" | "music" | "other"

/** The order a pass's videos are watched in: the story film first, then what the pass holds. */
export const PASS_VIDEO_KINDS: readonly PassVideoKind[] = [
  "film",
  "trailer",
  "effects",
  "rewards",
  "story",
  "music",
  "other",
]

const KIND_NAMES: Record<PassVideoKind, readonly [string, string]> = {
  film: ["Phim kỹ xảo", "Cinematic"],
  trailer: ["Trailer", "Trailer"],
  effects: ["Hiệu ứng chiêu thức", "Skill effects"],
  rewards: ["Phần quà", "Rewards"],
  story: ["Truyện", "Story"],
  music: ["Âm nhạc", "Music"],
  other: ["Khác", "Other"],
}

export const passVideoKindName = (kind: PassVideoKind, locale: string) => wordsIn(locale, KIND_NAMES[kind])

/**
 * The month a pass's first video went up, in the reader's zone: "11/2026", or "Nov 2026" in English. The channel posts
 * the pass's film a few days before it opens, so the month is when the pass came, not a date the game gave.
 */
export function passMonth(firstAt: string, locale: string) {
  const day = new Date(firstAt)
  if (!isVietnameseLocale(locale)) return dateFormat(locale, { month: "short", year: "numeric" }).format(day)
  return `${String(day.getMonth() + 1).padStart(2, "0")}/${day.getFullYear()}`
}

/** The year a pass belongs to in lists: the year it opened, else the year of its first video in the reader's zone. */
export function passYear(pass: Pick<BattlePass, "season" | "firstAt">) {
  if (pass.season) return Number(pass.season.from.slice(0, 4))
  return pass.firstAt ? new Date(pass.firstAt).getFullYear() : null
}

/** A day of the season lists (yyyy-mm-dd) as its parts, read as written: the game's days are VN days. */
const dayParts = (day: string) => day.split("-").map(Number) as [number, number, number]

/** The month a pass opened, as `passMonth` writes it, from its first day as the lists give it. */
export function passOpenMonth(from: string, locale: string) {
  const [year, month] = dayParts(from)
  if (!isVietnameseLocale(locale))
    return dateFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" }).format(Date.UTC(year, month - 1, 1))
  return `${String(month).padStart(2, "0")}/${year}`
}

/** A pass's days: "01/11 – 30/11/2026", "01/12/2026 – 13/01/2027"; "Nov 1 – Nov 30, 2026" in English. */
export function passDays(from: string, to: string, locale: string) {
  const [fromYear, fromMonth, fromDay] = dayParts(from)
  const [toYear, toMonth, toDay] = dayParts(to)
  if (!isVietnameseLocale(locale)) {
    const day = (year: number, month: number, date: number, withYear: boolean) =>
      dateFormat(locale, {
        month: "short",
        day: "numeric",
        ...(withYear ? { year: "numeric" } : {}),
        timeZone: "UTC",
      }).format(Date.UTC(year, month - 1, date))
    return `${day(fromYear, fromMonth, fromDay, fromYear !== toYear)} – ${day(toYear, toMonth, toDay, true)}`
  }
  const two = (value: number) => String(value).padStart(2, "0")
  const start = `${two(fromDay)}/${two(fromMonth)}${fromYear !== toYear ? `/${fromYear}` : ""}`
  return `${start} – ${two(toDay)}/${two(toMonth)}/${toYear}`
}

/** A season's days, with the market they are of when that is not the VN server: "Jan 6 – Jan 31, 2027 (Taiwan)". */
export function seasonDays({ from, to, market }: Pick<PassSeason, "from" | "to" | "market">, locale: string) {
  const days = passDays(from, to, locale)
  return market ? `${days} (${marketName(market.code, locale)})` : days
}

/** The skin fields a pass needs: which hero, its name and the label the game gives it. */
export interface PassSkin {
  heroId: string
  skinKey: string
  name: string
  badge?: { code: string } | null
}

/**
 * A prize of a pass as the season lists name it: a Wiki skin, a hero, or a skin the Wiki does not have yet, named as
 * the VN server names it.
 */
export type PassPrize<Skin extends PassSkin = PassSkin> =
  | { kind: "skin"; skin: Skin }
  | { kind: "hero"; heroCode: string }
  | { kind: "missing"; heroCode: string; name: string }

/** A prize the Wiki has pictures of, so it can stand for its pass. */
export type PassShown<Skin extends PassSkin = PassSkin> = Exclude<PassPrize<Skin>, { kind: "missing" }>

/** What a pass held, from the season lists. */
export interface PassSeason<Skin extends PassSkin = PassSkin> {
  /** First and last day, yyyy-mm-dd, VN days. */
  from: string
  to: string
  /** What its levels gave, lowest level first. */
  rewards: { level: number; prize: PassPrize<Skin> }[]
  /** One prize to pick at a level, in level order. */
  picks: { level: number | null; prizes: PassPrize<Skin>[] }[]
  wheel: PassPrize<Skin>[]
  /** The earlier passes whose skins it offered again; null for a pass with rewards of its own. */
  again: PassAgain<Skin> | null
  /** The market whose days and rewards these are, while the VN server has not named its own; null for the VN server's. */
  market: PassMarket | null
}

/** Reward skins of earlier passes that a pass offered again, one to pick at each level. */
export interface PassAgain<Skin extends PassSkin = PassSkin> {
  /** First and last of those passes. */
  from: number
  to: number
  /** The highest level first; in a level, the newest pass first. */
  levels: { level: number; skins: { pass: number; skin: Skin }[] }[]
}

export interface BattlePass<Skin extends PassSkin = PassSkin> {
  number: number
  /** The pass's theme as its titles name it, such as "Khe Uoc Hoang Gia"; null when no title names it clearly. */
  name: string | null
  /** When the first of its videos went up; null for a pass known only from skin labels. */
  firstAt: string | null
  /** Long videos, in the order of {@link PASS_VIDEO_KINDS}, then oldest first. */
  videos: PassVideo[]
  shorts: LibraryVideo[]
  /** Its reward skins the Wiki has, lowest level first where the season lists give levels. */
  skins: Skin[]
  /**
   * Where the skins come from: the season lists, their game label, or the names in the pass's video titles; null
   * without skins.
   */
  skinsFrom: "season" | "label" | "titles" | null
  /** Its days and rewards by level; null for a pass the season lists do not have yet. */
  season: PassSeason<Skin> | null
}

export interface PassVideo {
  video: LibraryVideo
  kind: PassVideoKind
}

export interface BattlePassBook<Skin extends PassSkin = PassSkin> {
  /** Newest first. */
  passes: BattlePass<Skin>[]
  /** Official videos about the battle pass itself that name no pass, newest first. */
  about: LibraryVideo[]
}

/** Lower case without accents, d-stroke as d and one kind of apostrophe, for comparing titles and names. */
export function foldTitle(text: string) {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .replace(/[’‘`´]/g, "'")
}

const ROMAN: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10 }

/** "so su menh" folded, with any spacing between its words. */
const WORDS = String.raw`so\s*su\s*menh`

const NUMBERED = [
  // so su menh 95, so su menh mua 40
  new RegExp(String.raw`\b${WORDS}\s*(?:mua\s*)?(\d{1,3})(?!\d)`),
  // so su menh mua III
  new RegExp(String.raw`\b${WORDS}\s*mua\s+(x|ix|viii|vii|vi|v|iv|iii|ii|i)\b`),
  // SSM 96, #SSM85, #RevSSM62Camp
  /ssm\s*(\d{1,3})(?!\d)/,
  // so su menh trang khuyet mua 23: a few words between, never past a "|"
  new RegExp(String.raw`\b${WORDS}\s+[^|\d]{1,30}?\bmua\s+(\d{1,3})(?!\d)`),
]

/** The words between "so su menh" and "mua N", which name the pass in the oldest titles. */
const NAME_BETWEEN = new RegExp(String.raw`\b${WORDS}\s+([^|\d]{3,30}?)\s+mua\s+\d`, "d")

/** The game's name and a bar that may sit between a pass's number and its name. */
const BEFORE_NAME = /^(?:lien quan\s*)?(?:\|\s*|l\s+(?=\S))?/

/** The number of the pass a title names, or null. "so su menh cap 60" is a level, not a pass. */
export function passNumberOf(title: string): number | null {
  const folded = foldTitle(title)
  for (const pattern of NUMBERED) {
    const found = pattern.exec(folded)
    if (!found) continue
    const value = ROMAN[found[1]!] ?? Number(found[1])
    if (value > 0) return value
  }
  return null
}

const KIND_WORDS: readonly [PassVideoKind, RegExp][] = [
  ["film", /phim ki?y? xao|cinematic|animated trailer|prologue/],
  ["story", /truyen tranh|truyen audio|\bcomic\b|cot truyen|\btap \d/],
  ["effects", /hieu ung|skill effect/],
  ["rewards", /tong hop (phan )?qua|phan qua/],
  ["music", /\bmv\b|\bmini ep\b|\bdance\b|\bfeat\b|ban nhac|\bmusic\b/],
  ["trailer", /trailer|trailler|co gi/],
]

/** What a title says its video shows. */
export function passVideoKind(title: string): PassVideoKind {
  const folded = foldTitle(title)
  return KIND_WORDS.find(([, words]) => words.test(folded))?.[0] ?? "other"
}

/**
 * Weight of a title's name for a pass: the film, trailers and reward reels name the pass, skin videos the skin. The film
 * wins a tie with a trailer that calls the pass by its skins.
 */
const NAME_WEIGHT: Record<PassVideoKind, number> = {
  film: 3,
  trailer: 2,
  rewards: 2,
  effects: 1,
  story: 1,
  music: 1,
  other: 1,
}

/** A name needs this much weight: one film or trailer, or two other videos that agree. */
const NAME_NEEDS = 2

/** Words that start a phrase which is no name: an episode, a question, a call to buy. */
const NOT_A_NAME =
  /^(tap \d|co gi|nhan |lien quan|garena|ingame|in-game|trailer|hieu ung|official|da ra mat|ra mat|dat truoc|mo ban)/

/** Words that say what a video is, never what the pass is called. */
const KIND_OF_VIDEO = /trailer|phim k[iy] xao|hieu ung|tong hop|truyen tranh|truyen audio|garena|lien quan mobile/

const NAME_END = /\s*(?:\||[-–—]\s|\s[-–—]|#|\(|\p{Extended_Pictographic}|\s+l\s)/u
const QUESTION = /\s*(?:co gi(?: hot| hap dan(?: den vay)?)?)\s*\??\s*$/

/** Words kept in capitals when a title written in capitals is set in title case. */
// vi-only: short names of game titles read from video titles
const ACRONYMS = new Set(["AIC", "APL", "AOG", "AWC", "SEA", "MC", "AI", "VN", "ĐTDV"])

/**
 * The title folded letter by letter, each letter where it was: a position in one is the same in the other. A mark
 * that folds to nothing, such as the variation selector after an emoji, becomes a space.
 */
function foldInPlace(text: string) {
  let folded = ""
  for (const letter of text) {
    if (letter.length > 1) {
      folded += letter
      continue
    }
    const one = foldTitle(letter)
    folded += one.length === 1 ? one : one.length ? letter.toLowerCase().slice(0, 1) : " "
  }
  return folded
}

/** The phrase a title gives the pass, around where it names the pass; null when there is none. */
export function passNameOf(title: string): string | null {
  const text = title.normalize("NFC")
  const folded = foldInPlace(text)
  let at: { start: number; end: number } | null = null
  for (const pattern of NUMBERED) {
    const found = pattern.exec(folded)
    if (found) {
      at = { start: found.index, end: found.index + found[0].length }
      break
    }
  }
  if (!at) return null
  const after = text.slice(at.end)
  const lead = /^\s*(?:[:\-–—]\s*)?/.exec(after)![0]
  let phrase = after.slice(lead.length)
  phrase = phrase.slice(BEFORE_NAME.exec(foldInPlace(phrase))![0].length)
  const end = NAME_END.exec(phrase)
  if (end) phrase = phrase.slice(0, end.index)
  phrase = phrase.replace(/["“”]/g, "").trim()
  const question = QUESTION.exec(foldInPlace(phrase))
  if (question) phrase = phrase.slice(0, question.index).trim()
  phrase = phrase.replace(/[\s:,.!?-]+$/, "").trim()
  const between = NAME_BETWEEN.exec(folded)?.indices?.[1]
  if (!phrase && between) phrase = text.slice(between[0], between[1]).trim()
  if (!phrase && !question) {
    // "LAM HAI GIAI NHAN - SO SU MENH 47": the name right before, after the last "|".
    const before = /(?:^|\|)\s*([^|]{3,40}?)\s+[-–—:]\s*$/.exec(text.slice(0, at.start))
    phrase = before ? before[1]!.replace(/\p{Extended_Pictographic}/gu, "").trim() : ""
  }
  const check = foldTitle(phrase)
  if (phrase.length < 3 || phrase.length > 40 || NOT_A_NAME.test(check) || KIND_OF_VIDEO.test(check)) return null
  return phrase
}

/** A name written in capitals set in title case, as the channel writes it in its other titles; acronyms stay. */
export function titleCase(name: string) {
  if (name !== name.toUpperCase()) return name
  return name
    .split(/(\s+)/)
    .map((word) =>
      ACRONYMS.has(word) || /\d/.test(word) || !/\p{L}/u.test(word)
        ? word
        : word.charAt(0) + word.slice(1).toLocaleLowerCase("vi"),
    )
    .join("")
}

/** The name most of a pass's titles give it, by weight; spellings that fold alike count as one. */
function chooseName(titles: readonly { title: string; kind: PassVideoKind }[]) {
  const tally = new Map<string, { weight: number; spellings: string[] }>()
  for (const { title, kind } of titles) {
    const name = passNameOf(title)
    if (!name) continue
    const key = foldTitle(name)
    const row = tally.get(key) ?? { weight: 0, spellings: [] }
    row.weight += NAME_WEIGHT[kind]
    row.spellings.push(name)
    tally.set(key, row)
  }
  const best = [...tally.values()].sort((a, b) => b.weight - a.weight)[0]
  if (!best || best.weight < NAME_NEEDS) return null
  // A spelling in mixed case is how the channel writes the name; capitals only when no title has another.
  const mixed = best.spellings.find((spelling) => spelling !== spelling.toUpperCase())
  return titleCase(mixed ?? best.spellings[0]!)
}

const LABEL = /^so-su-menh-(\d+)(?:-|$)/

/** The pass a skin label's code names (so-su-menh-95-vn-1 is pass 95), or null. */
export function badgePass(code: string | null | undefined): number | null {
  const found = LABEL.exec(code ?? "")
  return found ? Number(found[1]) : null
}

/** The pass a skin's game label names, or null. */
export function labelledPass(skin: PassSkin): number | null {
  return badgePass(skin.badge?.code)
}

/** Whether a folded title holds a folded name as whole words. */
function holds(title: string, name: string) {
  let from = 0
  for (;;) {
    const at = title.indexOf(name, from)
    if (at < 0) return false
    const before = at === 0 || !/[\p{L}\p{N}]/u.test(title[at - 1]!)
    const end = at + name.length
    const after = end >= title.length || !/[\p{L}\p{N}]/u.test(title[end]!)
    if (before && after) return true
    from = at + 1
  }
}

/** Skin names shorter than this are words a title can hold by chance. */
const SHORTEST_SKIN_NAME = 4

/** A title without the channel's name, marks and spacing: two uploads of one video read the same. */
function twinKey(video: LibraryVideo) {
  const title = foldTitle(video.title)
    .replace(/garena lien quan mobile|garena/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "")
  return `${video.form}:${title}`
}

/** One of each video both channels posted, or one channel posted twice: the most watched. */
function withoutTwins(videos: readonly LibraryVideo[]) {
  const kept = new Map<string, LibraryVideo>()
  for (const video of videos) {
    const key = twinKey(video)
    const held = kept.get(key)
    if (!held || (video.viewCount ?? 0) > (held.viewCount ?? 0)) kept.set(key, video)
  }
  return [...kept.values()]
}

const HERO_PRIZE = "hero:"

/** A reference of the season lists (see `battle-pass-seasons.ts`) as a prize; null for a skin key the Wiki lacks. */
export function passPrize<Skin extends PassSkin>(reference: string, byKey: Map<string, Skin>): PassPrize<Skin> | null {
  if (reference.startsWith(HERO_PRIZE)) return { kind: "hero", heroCode: reference.slice(HERO_PRIZE.length) }
  const bar = reference.indexOf("|")
  if (bar > 0) return { kind: "missing", heroCode: reference.slice(0, bar), name: reference.slice(bar + 1) }
  const skin = byKey.get(reference)
  return skin ? { kind: "skin", skin } : null
}

/** The skins of earlier passes a pass offered again, by the level that gave them there. */
function readAgain<Skin extends PassSkin>(
  [from, to]: readonly [number, number],
  byKey: Map<string, Skin>,
  seasons: readonly PassSeasonRow[],
): PassAgain<Skin> {
  const levels = new Map<number, { pass: number; skin: Skin }[]>()
  const passes = seasons.filter((row) => row.number >= from && row.number <= to).sort((a, b) => b.number - a.number)
  for (const row of passes)
    for (const [level, reference] of row.rewards) {
      const prize = passPrize(reference, byKey)
      if (prize?.kind !== "skin") continue
      levels.set(level, [...(levels.get(level) ?? []), { pass: row.number, skin: prize.skin }])
    }
  return {
    from,
    to,
    levels: [...levels].map(([level, skins]) => ({ level, skins })).sort((a, b) => b.level - a.level),
  }
}

function readSeason<Skin extends PassSkin>(
  row: PassSeasonRow,
  byKey: Map<string, Skin>,
  seasons: readonly PassSeasonRow[],
): PassSeason<Skin> {
  const prizes = (references: readonly string[]) => references.flatMap((reference) => passPrize(reference, byKey) ?? [])
  return {
    from: row.from,
    to: row.to,
    rewards: row.rewards
      .flatMap(([level, reference]) => {
        const prize = passPrize(reference, byKey)
        return prize ? [{ level, prize }] : []
      })
      .sort((a, b) => a.level - b.level),
    picks: row.picks.map(([level, references]) => ({ level, prizes: prizes(references) })),
    wheel: prizes(row.wheel),
    again: row.again ? readAgain(row.again, byKey, seasons) : null,
    market: row.market ?? null,
  }
}

/** The Wiki skins among a season's rewards, in level order. */
const seasonSkins = <Skin extends PassSkin>(season: PassSeason<Skin>) =>
  season.rewards.flatMap(({ prize }) => (prize.kind === "skin" ? [prize.skin] : []))

/**
 * Every pass the season lists (`PASS_SEASONS`, passed in by the page so that the skin viewer, which reads labels here,
 * does not load them), the videos and the skin labels know, newest first. A pass's skins are its rewards in the
 * season lists, then any other skin its game label names; a pass the lists lack gets its labelled skins, or before the
 * labels the skins its video titles name together with the skin's hero. A title that names no number but the name of
 * a pass (SO SU MENH "APL 2026") files with that pass.
 */
export function readBattlePasses<Skin extends PassSkin>(
  videos: readonly LibraryVideo[],
  skins: readonly Skin[],
  seasons: readonly PassSeasonRow[] = [],
): BattlePassBook<Skin> {
  const unique = withoutTwins([...new Map(videos.map((video) => [video.id, video])).values()])
  const numbered = new Map<number, LibraryVideo[]>()
  const unnumbered: LibraryVideo[] = []
  for (const video of unique) {
    const number = passNumberOf(video.title)
    if (number === null) unnumbered.push(video)
    else numbered.set(number, [...(numbered.get(number) ?? []), video])
  }

  const names = new Map<number, string | null>()
  for (const [number, list] of numbered) {
    names.set(number, chooseName(list.map((video) => ({ title: video.title, kind: passVideoKind(video.title) }))))
  }
  // A pass named by its name alone: the longest known name a title holds.
  const byName = [...names]
    .flatMap(([number, name]) => (name && name.length >= 5 ? [{ number, name: foldTitle(name) }] : []))
    .sort((a, b) => b.name.length - a.name.length)
  const about: LibraryVideo[] = []
  for (const video of unnumbered) {
    const title = foldTitle(video.title)
    const named = /\bso\s*su\s*menh\b|ssm/.test(title) ? byName.find((row) => holds(title, row.name)) : undefined
    if (named) numbered.set(named.number, [...numbered.get(named.number)!, video])
    else if (/\bso\s*su\s*menh\b/.test(title)) about.push(video)
  }

  const labelled = new Map<number, Skin[]>()
  const anyLabel = new Set<string>()
  for (const skin of skins) {
    const number = labelledPass(skin)
    if (number === null) continue
    labelled.set(number, [...(labelled.get(number) ?? []), skin])
    anyLabel.add(skin.skinKey)
  }
  const byHero = new Map<string, Skin[]>()
  for (const skin of skins) byHero.set(skin.heroId, [...(byHero.get(skin.heroId) ?? []), skin])

  const byKey = new Map(skins.map((skin) => [skin.skinKey, skin]))
  const seasonRows = new Map(seasons.map((row) => [row.number, row]))

  const numbers = new Set([...numbered.keys(), ...labelled.keys(), ...seasonRows.keys()])
  const passes = [...numbers].map((number): BattlePass<Skin> => {
    const list = numbered.get(number) ?? []
    const long = list.filter((video) => video.form !== "SHORT")
    const shorts = list.filter((video) => video.form === "SHORT").sort(byTime)
    const passVideos = long
      .map((video) => ({ video, kind: passVideoKind(video.title) }))
      .sort((a, b) => PASS_VIDEO_KINDS.indexOf(a.kind) - PASS_VIDEO_KINDS.indexOf(b.kind) || byTime(a.video, b.video))
    const first = [...list].sort(byTime)[0]
    const row = seasonRows.get(number)
    const season = row ? readSeason(row, byKey, seasons) : null
    const rewarded = season ? seasonSkins(season) : []
    const others = (labelled.get(number) ?? []).filter((skin) => !rewarded.includes(skin))
    let passSkins = [...rewarded, ...others]
    let skinsFrom: BattlePass["skinsFrom"] = rewarded.length ? "season" : passSkins.length ? "label" : null
    if (!passSkins.length && !season?.rewards.length) {
      passSkins = titledSkins(list, byHero, anyLabel)
      if (passSkins.length) skinsFrom = "titles"
    }
    return {
      number,
      name: names.get(number) ?? null,
      firstAt: first?.publishedAt ?? null,
      videos: passVideos,
      shorts,
      skins: passSkins,
      skinsFrom,
      season,
    }
  })
  passes.sort((a, b) => b.number - a.number)
  about.sort((a, b) => byTime(b, a))
  return { passes, about }
}

/**
 * What stands for a pass where there is room for a few prizes, the most valuable first: its skins from the highest
 * level down, the one a pass is bought for ahead of the rest, then its other skins. A hero leads them when the highest
 * level gave a hero (pass 2); one given at a lower level stays out, since skins are what a pass is about. A pass that
 * only offered earlier passes' skins again shows those, the highest level's first and the newest pass's first in a
 * level.
 */
export function passShowcase<Skin extends PassSkin>(
  pass: Pick<BattlePass<Skin>, "season" | "skins">,
): PassShown<Skin>[] {
  const asPrize = (skin: Skin) => ({ kind: "skin" as const, skin })
  const rewards = [...(pass.season?.rewards ?? [])].sort((a, b) => b.level - a.level).map(({ prize }) => prize)
  const lead = rewards[0]?.kind === "hero" ? [rewards[0]] : []
  const skins = new Set([...rewards.flatMap((prize) => (prize.kind === "skin" ? [prize.skin] : [])), ...pass.skins])
  const own = [...lead, ...[...skins].map(asPrize)]
  if (own.length) return own
  return (pass.season?.again?.levels ?? []).flatMap((row) => row.skins.map(({ skin }) => asPrize(skin)))
}

/** The skins among what stands for a pass, for the skin viewer to step through and for words that name them. */
export const shownSkins = <Skin extends PassSkin>(shown: readonly PassShown<Skin>[]) =>
  shown.flatMap((prize) => (prize.kind === "skin" ? [prize.skin] : []))

/** The code of the hero that leads a pass's showcase; null when a skin does. */
export function passLeadHero(pass: Pick<BattlePass, "season" | "skins">): string | null {
  const lead = passShowcase(pass)[0]
  return lead?.kind === "hero" ? lead.heroCode : null
}

const byTime = (a: LibraryVideo, b: LibraryVideo) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt)

/** The skins a pass's titles name beside the skin's hero, leaving out skins whose label gives them to a pass. */
function titledSkins<Skin extends PassSkin>(
  videos: readonly LibraryVideo[],
  byHero: Map<string, Skin[]>,
  labelled: Set<string>,
) {
  const found = new Map<string, Skin>()
  for (const video of videos) {
    const title = foldTitle(video.title)
    for (const heroId of video.heroIds) {
      for (const skin of byHero.get(heroId) ?? []) {
        const name = foldTitle(skin.name).replace(/["“”]/g, "").trim()
        if (name.length < SHORTEST_SKIN_NAME || labelled.has(skin.skinKey)) continue
        if (holds(title, name)) found.set(skin.skinKey, skin)
      }
    }
  }
  return [...found.values()]
}
