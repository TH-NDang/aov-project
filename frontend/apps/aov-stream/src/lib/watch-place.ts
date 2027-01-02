import type { PublishedGame, Selection, VodPause } from "@aov/community-contracts"
import { gameToVideo, videoToGame } from "@aov/ui/lib/game-video"
import { fightAt } from "./fight-story.ts"
import { orderedParticipants, present } from "./tournament-model.ts"
import type { WatchAddress } from "./watch-routes.ts"
import { lastOf, WATCH } from "./watch-story.ts"
import {
  timed,
  type Chapter,
  type MomentKind,
  type Place,
  type Score,
  type Story,
  type StoryPart,
  type TimedChapter,
  type WatchFight,
  type WatchMatch,
  type WatchPause,
  type WatchTeam,
} from "./watch-types.ts"

/** The team that called a pause of a game, where the record names one (from AIC 2026 on). */
export function pauseTeam({ sides }: Pick<Chapter, "sides">, { side }: VodPause): WatchTeam | null {
  if (!side) return null
  return sides.A === side ? "A" : sides.B === side ? "B" : null
}

/** The pauses of a game that a known team called, in their order. */
export const calledPauses = (chapter: Chapter): WatchPause[] =>
  chapter.pauses.flatMap((pause) => {
    const team = pauseTeam(chapter, pause)
    return team ? [{ at: pause.atSeconds, seconds: pause.durationSeconds, team }] : []
  })

/** The team that called the pause a game stands still in at a second of its clock; null where none is named. */
export function pausedBy(chapter: Chapter, clock: number): WatchTeam | null {
  const pause = chapter.pauses.find(({ atSeconds }) => atSeconds === clock)
  return pause ? pauseTeam(chapter, pause) : null
}

/** The pause of the broadcast a second of the video lies in, as seconds of the video. */
function pauseAt(chapter: TimedChapter, second: number) {
  for (const pause of chapter.pauses) {
    const from = gameToVideo(chapter.zero, chapter.pauses, pause.atSeconds)
    const to = from + pause.durationSeconds
    if (second > from && second < to) return { from, to }
  }
  return null
}

function placeInGame(chapter: TimedChapter, next: Chapter | null, second: number): Place | null {
  const left = chapter.zero - second
  if (chapter.draftStart != null && second < (chapter.lock ?? chapter.zero))
    return { state: "DRAFT", chapter, next, clock: null, left, over: false }
  if (second < chapter.zero) return { state: "WAIT", chapter, next, clock: null, left, over: false }
  if (second >= chapter.end + WATCH.tell) return null
  const clock = Math.min(chapter.length, videoToGame(chapter.zero, chapter.pauses, second))
  const pause = pauseAt(chapter, second)
  return pause
    ? { state: "PAUSE", chapter, next, clock, left: pause.to - second, over: false }
    : { state: "PLAY", chapter, next, clock, left: null, over: false }
}

/** Where a game begins for someone who waits for it: its draft, or else its 0:00 or the second its link names. */
const opening = (chapter: Chapter) => chapter.draftStart ?? chapter.zero ?? chapter.from ?? 0

/** Where a second of a video stands in the match. */
export function placeAt(story: Story, video: string | null, second: number): Place {
  const own = story.chapters.filter((chapter) => chapter.parts.length > 0 && chapter.video === video)
  if (!own.length) return { state: "UNKNOWN", chapter: null, next: null, clock: null, left: null, over: false }

  const span = story.chapters.find(
    (chapter) =>
      chapter.span && chapter.video === video && second >= chapter.span.from && second < (chapter.span.to ?? Infinity),
  )
  if (span) {
    const next = own.find((chapter) => chapter.from! > second) ?? null
    return { state: "SPAN", chapter: span, next, clock: null, left: next && next.from! - second, over: false }
  }

  const chapter = lastOf(own, ({ from }) => second >= from!)
  if (!chapter)
    return { state: "BEFORE", chapter: null, next: own[0], clock: null, left: opening(own[0]) - second, over: false }

  const next = story.chapters.slice(chapter.index + 1).find((later) => later.parts.length > 0) ?? null
  const left = next?.video === video ? opening(next) - second : null
  const rest = chapter.index < story.chapters.length - 1 ? "BREAK" : "AFTER"
  if (timed(chapter))
    return (
      placeInGame(chapter, next, second) ?? { state: rest, chapter, next, clock: chapter.length, left, over: false }
    )

  const end = chapter.end!
  if (next?.video !== video && second >= end - WATCH.linkTail + WATCH.linkOver)
    return { state: rest, chapter, next, clock: null, left, over: false }
  return { state: "GAME", chapter, next, clock: null, left, over: second >= end }
}

/** The games without a time that stand in one stretch of the video. */
export const spanGames = (story: Story, { span, video }: Chapter) =>
  story.chapters.filter((other) => other.video === video && other.span?.from === span?.from)

/**
 * The game being drafted while its match is played, where the video has gone past every game it has a time for, in the
 * break after the last of them or in the stretch the untimed games lie in: what is drafted of it is told turn by turn
 * as it is recorded, though the video has no time for it yet.
 */
export function draftNow(story: Story, place: Place | null): Chapter | null {
  if (place?.state === "SPAN") return spanGames(story, place.chapter).find((chapter) => chapter.game.drafting) ?? null
  if (place?.state !== "BREAK") return null
  const after = story.chapters.slice(place.chapter.index + 1)
  return after.find((chapter) => chapter.game.drafting && !chapter.parts.length) ?? null
}

/** The second of the story for a second of a video; between two parts it stands at the end of the earlier one. */
export function toStory(
  story: Story,
  video: string,
  second: number,
): { at: number; inside: boolean; chapter: Chapter | null; part: StoryPart | null } {
  let found: ReturnType<typeof toStory> = { at: 0, inside: false, chapter: null, part: null }
  let reached = false
  for (const chapter of story.chapters)
    for (const part of chapter.parts) {
      const end = { at: part.at + part.seconds, inside: false, chapter, part }
      if (chapter.video !== video) {
        if (!reached) found = end
        continue
      }
      if (second < part.from) return found
      if (second < part.to) return { at: part.at + second - part.from, inside: true, chapter, part }
      reached = true
      found = end
    }
  return found
}

/** The video and its second for a second of the story. */
export function toVideo(
  story: Story,
  at: number,
): { video: string; second: number; chapter: Chapter; part: StoryPart } | null {
  let last: ReturnType<typeof toVideo> = null
  for (const chapter of story.chapters)
    for (const part of chapter.parts) {
      const video = chapter.video!
      if (at < part.at + part.seconds) return { video, second: part.from + Math.max(0, at - part.at), chapter, part }
      last = { video, second: part.to, chapter, part }
    }
  return last
}

/**
 * Whether the room of a match can show what an address names: its game has a video, a teamfight a time in it, and the
 * game a place of its own where one of its players is meant. What it cannot show stands on the page of the game.
 */
export function roomShows(story: Story, { game, player, fight }: WatchAddress): boolean {
  if (game == null) return true
  const chapter = story.chapters.find(({ number }) => number === game)
  if (!chapter?.video) return false
  if (fight != null) return timed(chapter)
  return !player || !chapter.span || spanGames(story, chapter).length < 2
}

/** How many games have ended at a place, in the order they were played. */
function endedAt(place: Place | null) {
  if (!place) return 0
  if (place.state === "BEFORE") return place.next?.index ?? 0
  if (!place.chapter) return 0
  return place.chapter.index + (place.state === "BREAK" || place.state === "AFTER" ? 1 : 0)
}

type Scored = Pick<WatchMatch, "story" | "before">

/** How both teams stand after so many of the games that are published. */
export function scoreAfter({ story, before }: Scored, games: number): Score {
  const score = { ...before }
  for (const { winner } of story.chapters.slice(0, games)) if (winner) score[winner] += 1
  return score
}

/** How both teams stand at a place: the games that have ended before it. */
export function scoreAt(match: Scored, place: Place | null): Score {
  return scoreAfter(match, endedAt(place))
}

/**
 * The teams of a game from top to bottom: the one on the blue side first, as the recorder of the Admin draws them, so
 * they change places from game to game. Where nobody recorded the sides the first team of the match is on top.
 */
export const teamsDown = ({ sides }: Pick<Chapter, "sides">): [WatchTeam, WatchTeam] =>
  sides.B === "BLUE" || sides.A === "RED" ? ["B", "A"] : ["A", "B"]

/** The teamfight on screen at a place, from the second it is watched from to its end; of two that meet, the later. */
export function fightOn(place: Place | null): WatchFight | null {
  if (place?.state !== "PLAY" && place?.state !== "PAUSE") return null
  const { clock, chapter } = place
  return lastOf(chapter.fights, ({ from, to }) => clock >= fightAt({ fromSeconds: from }) && clock <= to) ?? null
}

const COUNTED: MomentKind[] = ["KILL", "TURRET", "ABYSSAL_DRAGON", "DARK_SLAYER", "BOSS"]
/** Seconds after the last recorded moment from which the counts may be behind, unless the game ends within them. */
export const SILENT = 90

/**
 * What each team has taken up to a second of the game: the kills the scoreboard showed when the last fight that read it
 * ended, none where no fight read it, and the objectives. `upTo`: the second the records of the game end at.
 */
export function countsAt(
  chapter: Chapter,
  clock: number,
): {
  kinds: MomentKind[]
  A: Partial<Record<MomentKind, number>>
  B: Partial<Record<MomentKind, number>>
  upTo: number | null
} {
  const ends = [...chapter.moments.map(({ at }) => at), ...chapter.fights.map(({ to }) => to)]
  const last = ends.length ? Math.max(...ends) : undefined
  const boards = chapter.fights.filter((fight) => fight.board)
  const kinds = COUNTED.filter((kind) =>
    kind === "KILL" ? boards.length > 0 : chapter.moments.some((moment) => moment.kind === kind),
  )
  const count = (team: WatchTeam, kind: MomentKind) =>
    kind === "KILL"
      ? Math.max(0, ...boards.filter((fight) => fight.to <= clock).map((fight) => fight.board![team]))
      : chapter.moments
          .filter((moment) => moment.team === team && moment.kind === kind && moment.at <= clock)
          .reduce((sum, moment) => sum + moment.count, 0)
  const taken = (team: WatchTeam): Partial<Record<MomentKind, number>> =>
    Object.fromEntries(kinds.map((kind) => [kind, count(team, kind)]))
  const silent = last != null && clock > last + SILENT && chapter.length != null && chapter.length - last > SILENT
  return { kinds, A: taken("A"), B: taken("B"), upTo: silent ? last : null }
}

/** A game before the one being drafted, with the heroes each team played in it lane by lane; null where none is known. */
export interface UsedGame {
  game: PublishedGame
  A: (Selection | null)[]
  B: (Selection | null)[]
}

/** The shortest series whose last game opens every hero again: a best-of-seven's game seven, never a BO3's or BO5's. */
export const OPEN_LAST_GAME_FROM = 7

/**
 * Whether a game is the last of a series long enough to open every hero again, in which each team may again pick the
 * heroes it played before.
 */
export function picksAgain(story: Story, chapter: Chapter): boolean {
  return (
    !chapter.game.series.repeatPicksAllowed && story.bestOf >= OPEN_LAST_GAME_FROM && chapter.number >= story.bestOf
  )
}

/**
 * The games before one, with the heroes each team played, while it may not pick them again: not where repeats are
 * allowed, nor in game seven of a best-of-seven. Of a game that is not published nobody can say whom it took, so after one
 * there are none.
 */
export function usedBefore(story: Story, chapter: Chapter): UsedGame[] {
  if (chapter.game.series.repeatPicksAllowed || picksAgain(story, chapter)) return []
  if (chapter.index < chapter.number - 1) return []
  return story.chapters.slice(0, chapter.index).map(({ game }) => {
    const used: UsedGame = { game, A: [], B: [] }
    for (const side of game.content.sides)
      used[side.teamId === story.teams?.[0] ? "A" : "B"] = orderedParticipants(side.participants).map(({ hero }) =>
        present(hero) ? hero : null,
      )
    return used
  })
}
