import { cardStamp } from "@aov/ui/lib/card-stamp"
import { localeText } from "@aov/ui/lib/locale-text"
import { formatInZone } from "@aov/ui/lib/time-zone"
import { planZone, type CompetitionMatch } from "../match-model.ts"
import { matchRound, matchSides, plannedDay } from "../match-schedule.ts"
import { STREAM_SITE_NAME, type StreamPicture } from "../stream-head.ts"

/*
 * The picture of a link to a match: both teams, the score or when they meet, the round and the tournament. The share
 * service draws it from the same words (ADR-103), and its address changes when they do, so a chat app that kept the
 * picture of a match to come asks for the one with the score.
 */

/** What the picture of a match tells. */
export type MatchCard = {
  sides: {
    name: string
    short: string
    logoUrl: string | null
    logoDarkUrl: string | null
    score: number | null
    won: boolean
    lost: boolean
  }[]
  round: string | null
  tournament: string
  coverUrl: string | null
  bestOf: number
  /** When it is planned for, on the calendar of the zone it is played in; `zone` is how far that is from UTC. */
  day: string | null
  hour: string | null
  zone: string | null
}

export function matchCard(entry: CompetitionMatch, locale: string): MatchCard {
  const { match, competition } = entry
  const { plan, tournament } = competition.content
  const say = localeText(locale)
  const at = (options: Intl.DateTimeFormatOptions) =>
    (match.scheduledAt && formatInZone(match.scheduledAt, planZone(plan), options, locale)) || null
  const date = { day: "2-digit", month: "2-digit", year: "numeric" } as const
  const open = plannedDay(entry)
  const hour = at({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
  // Written in English, whose short form is the same plain "GMT+7" for a reader of any language.
  const zone = match.scheduledAt
    ? formatInZone(match.scheduledAt, planZone(plan), { timeZoneName: "shortOffset" }, "en-US").match(/GMT\S*/)?.[0]
    : null
  return {
    sides: matchSides(entry, locale).map(({ known, name, fullName, logoUrl, logoDarkUrl, score, won, lost }) => ({
      name: known ? fullName : say("Chờ xác định", "To be decided"),
      short: known ? name : "?",
      logoUrl: logoUrl || null,
      logoDarkUrl: logoDarkUrl || null,
      ...{ score, won, lost },
    })),
    round: matchRound(entry, locale) || null,
    tournament: tournament.name,
    coverUrl: tournament.coverUrl || null,
    bestOf: match.bestOf,
    day: at(date) ?? (open && open.split("-").reverse().join("/")),
    hour,
    zone: zone ?? null,
  }
}

/** Where the pictures of matches are drawn: `/share/match/vi/{competition}/{match}.jpg?v=…`. */
export const MATCH_CARD_PATH = "/share/match"
/** The drawing of these pictures; a new one renews the picture of every link. */
const MATCH_CARD_LOOK = 1

export const matchCardStamp = (card: MatchCard) => cardStamp([card, MATCH_CARD_LOOK, STREAM_SITE_NAME])

/** The picture of a match in the reader's language; none while neither team is known. */
export function matchPicture(entry: CompetitionMatch, locale: string): StreamPicture | null {
  const sides = matchSides(entry, locale)
  if (!sides.some(({ known }) => known)) return null
  const card = matchCard(entry, locale)
  const place = [entry.competition.id, entry.match.key].map(encodeURIComponent).join("/")
  return {
    url: `${MATCH_CARD_PATH}/${locale.startsWith("en") ? "en" : "vi"}/${place}.jpg?v=${matchCardStamp(card)}`,
    wide: true,
    width: 1200,
    height: 630,
    alt: `${card.sides.map(({ name }) => name).join(" vs ")}, ${card.tournament}`,
  }
}
