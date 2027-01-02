import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { readVideoLink } from "@aov/ui/lib/video-playback"
import { useLocation, useNavigate } from "react-router"
import type { PublishedGame } from "@aov/community-contracts"
import { useAhead } from "../../../components/on-demand"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { placeNow } from "../../../components/video-place"
import { watch } from "../../../components/watch-session"
import { matchSeriesId, orderedMatchGames, type CompetitionMatch } from "../../../lib/match-model"
import { matchSides, type MatchSide } from "../../../lib/match-schedule"
import { matchGamesQuery } from "../../../lib/tournament-api"
import { useNow } from "../../../lib/use-now"
import { cutsOf } from "../../../lib/watch-cuts"
import {
  gameTeams,
  matchBegun,
  matchOver,
  recordedScore,
  roomNext,
  scoreBefore,
  watchSide,
} from "../../../lib/watch-match"
import { roomShows } from "../../../lib/watch-place"
import { gameHref, readWatch, targetOf, WATCH_KEYS, type WatchAddress } from "../../../lib/watch-routes"
import { openingOf } from "../../../lib/watch-start"
import type { WatchView } from "../../../lib/watch-store"
import { storyOf } from "../../../lib/watch-story"
import type { Story, WatchLength, WatchMatch, WatchTarget } from "../../../lib/watch-types"
import { roomInside } from "./room-inside"
import type { Match } from "./use-match"
import type { RoomFacts } from "./watch-facts"

/** Both teams of a match as its games name them, or as its plan does while no game is recorded. */
function teamsOf([game]: PublishedGame[], entry: CompetitionMatch | undefined, locale: string) {
  if (game) return gameTeams(game, locale)
  if (!entry) return null
  const [a, b] = matchSides(entry, locale)
  const named = (side: MatchSide) => watchSide(side.teamId, { ...side, name: side.fullName, shortName: side.name })
  return { A: named(a), B: named(b) }
}

/** Whether the last game of a match is on, or has ended. */
function nearsEnd({ place }: WatchView, { chapters }: Story) {
  const chapter = place?.chapter ?? place?.next
  return !!chapter && chapter.index === chapters.length - 1
}

/**
 * The match as it can be watched, and what its room says of it. `film` is null while its games load, and for a match
 * that has no video or has not begun; `coming` says that the games of a match whose own link is a video are on their way.
 * `address` is the place in it that the address of the page names; where the video cannot show what it names,
 * `elsewhere` is the page of its game, which can.
 */
export function useMatchWatch(match: Match, { up, mvp, honour }: Pick<RoomFacts, "up" | "mvp" | "honour">) {
  const { languageTag } = useStreamLocale()
  const { pathname, search } = useLocation()
  const now = useNow()
  const { entry, live, beside, series, games, list, linkedSeriesId, head } = match
  const source = series?.sourceUrl
  const watchable = !!games.data && matchBegun(entry, list, now)
  const finished = matchOver(entry, series)
  const story = useMemo(() => storyOf(list, source), [list, source])
  const cuts = useMemo(() => cutsOf(story), [story])
  const teams = useMemo(() => teamsOf(list, entry, languageTag), [list, entry, languageTag])
  const score = head && recordedScore(head.teams, teams?.A.id)
  const { A, B } = scoreBefore(story, score)
  const before = useMemo(() => ({ A, B }), [A, B])
  const film = useMemo<WatchMatch | null>(
    () =>
      linkedSeriesId && watchable && teams && story.level !== "NONE"
        ? { seriesId: linkedSeriesId, href: pathname, teams, story, cuts, before, live, finished }
        : null,
    [linkedSeriesId, watchable, pathname, teams, story, cuts, before, live, finished],
  )
  // Before anything is drawn, as the room reads this match beside the place of the one the player has.
  useLayoutEffect(() => {
    if (film) watch.update(film)
  }, [film])

  const after = beside?.after
  const afterId = after ? matchSeriesId(after) : undefined
  const ending = useWatch((view) => !!film && view.match?.seriesId === film.seriesId && nearsEnd(view, story))
  const ahead = useQuery({ ...matchGamesQuery(afterId), enabled: !!afterId && ending })
  const nextWatchable = useMemo(() => {
    if (!after || !afterId || !ahead.data) return false
    const list = orderedMatchGames(ahead.data, afterId)
    const link = after.competition.content.series[afterId]?.sourceUrl
    return matchBegun(after, list, now) && storyOf(list, link).level !== "NONE"
  }, [after, afterId, ahead.data, now])

  const played = live || !!head?.teams.every((team) => team.score != null)
  const address = useMemo(() => film && targetOf(film, readWatch(search), watch.kept()), [film, search])
  const asked = readWatch(search)
  const own = asked && list.find((game) => game.content.number === asked.game && !game.drafting)
  const elsewhere = asked && own && !roomShows(story, asked) ? gameHref(own.id, asked) : null
  const facts: RoomFacts | null = head && {
    up,
    round: head.round,
    bestOf: head.bestOf,
    score,
    mvp,
    honour,
    next: entry && after ? roomNext(entry, after, nextWatchable, languageTag) : null,
  }
  const coming = !!linkedSeriesId && games.isPending && played && !!source && !!readVideoLink(source)?.providerVideoId
  return { film, coming, facts, address, elsewhere }
}

/** What a link that leads to the page of a match asks of it. */
type Asked = { play?: boolean; length?: WatchLength; room?: boolean }

/** Plays a match whose page was opened to be watched. */
function play(film: WatchMatch, address: WatchTarget | null, asked: WatchLength | undefined) {
  const stop = watch.remembered(film.seriesId)
  const opening = openingOf(film, { view: watch.view(), stop, address, asked, kept: watch.kept() })
  if (opening) watch.open(film, opening.target, opening.length)
}

/**
 * Shows the video of a match on its page as the page opens, where it would begin, waiting for a press; a video of the
 * match that is open already goes on in its room. The video of another match gives way to it, and is remembered where it
 * was. Says whether there is anything to show.
 */
function show(film: WatchMatch, address: WatchTarget | null) {
  const view = watch.view()
  if (view.match?.seriesId === film.seriesId && view.player !== "CLOSED") return true
  const stop = watch.remembered(film.seriesId)
  const opening = openingOf(film, { view, stop, address, asked: undefined, kept: watch.kept() })
  if (opening) watch.open(film, opening.target, opening.length, false)
  return !!opening
}

/**
 * The room of a match with a video stands in place of its head: its video is there as the page opens, waiting for a
 * press, a link that was pressed to watch plays it, and a video that was ended from the small player comes back into it.
 * The address then names no place any more; `named` keeps what it did name, for the room to open there: a player's
 * build, or the teamfights of a game. `room` says whether the room holds the video of this match yet; `none` that there
 * is nothing to show, and the page keeps its head.
 */
export function useRoom(film: WatchMatch | null, address: WatchTarget | null) {
  const { pathname, search, hash, state } = useLocation()
  const navigate = useNavigate()
  const seriesId = film?.seriesId
  const room = useWatch((view) => !!seriesId && view.match?.seriesId === seriesId)

  const [kept, setKept] = useState<{ seriesId: string; named: WatchAddress } | null>(null)
  const toPlainAddress = () => {
    const named = readWatch(search)
    if (seriesId && named) setKept({ seriesId, named })
    const query = new URLSearchParams(search)
    for (const key of WATCH_KEYS) query.delete(key)
    void navigate({ pathname, search: query.toString(), hash }, { replace: true })
  }

  const asked = state as Asked | null
  // A page that opens its room by itself asks for the inside of it before it knows its video.
  useEffect(() => {
    if (asked?.play || asked?.room) roomInside.ask()
  }, [asked])
  useAhead(roomInside, !!film)
  const answered = useRef<Asked | null>(null)
  const answer = useEffectEvent((to: Asked) => {
    if (!film || answered.current === to) return
    answered.current = to
    // Without a press on this visit a browser would not let the video sound, so it waits in the room for one instead.
    if (to.play && (navigator.userActivation?.hasBeenActive ?? true)) play(film, address, to.length)
    else if (!to.room) return
    toPlainAddress()
  })
  useEffect(() => {
    if (seriesId && asked) answer(asked)
  }, [seriesId, asked])

  const [none, setNone] = useState<string | null>(null)
  const arrive = useEffectEvent((id: string) => {
    if (!film) return
    if (!show(film, address)) return setNone(id)
    if (readWatch(search)) toPlainAddress()
  })
  useEffect(() => {
    if (seriesId && !room) arrive(seriesId)
  }, [seriesId, room])

  // A video that could not be played is let go of with its page, as there is nothing to go on with elsewhere. One that
  // was never played goes too, once the next page stands: unless that page shows the same match.
  useEffect(() => {
    if (!seriesId) return
    return () => {
      if (watch.view().failure) return watch.close()
      setTimeout(() => {
        const { match, cued } = watch.view()
        if (cued && match?.seriesId === seriesId && placeNow()?.seriesId !== seriesId) watch.close()
      })
    }
  }, [seriesId])

  return {
    room,
    none: !!seriesId && none === seriesId,
    named: kept?.seriesId === seriesId ? (kept?.named ?? null) : null,
  }
}
