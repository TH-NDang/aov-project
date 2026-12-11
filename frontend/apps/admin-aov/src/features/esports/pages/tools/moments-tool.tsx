import { useMemo, useState } from "react"
import { ChevronDown } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { EventComposer } from "../../components/game/event-composer"
import { FightBar } from "../../components/game/fight-bar"
import { FightForm } from "../../components/game/fight-form"
import { FightList } from "../../components/game/fight-list"
import { PauseControl } from "../../components/game/pause-control"
import { MomentList } from "../../components/game/moment-list"
import { ObjectivePad } from "../../components/game/objective-pad"
import { usePlayheadValue } from "../../components/game/use-playhead"
import { objectivesIn, readFights, scoreBefore } from "../../model/fights"
import { placeAt } from "../../model/playback-place"
import { chapterClock, chapterVideo } from "../../model/series-vod"
import { objectivesAt, type TimelineEvent } from "../../model/timeline"
import { readTimeline } from "../../model/timeline-io"
import { videoToGame, youtubeWatchUrl } from "../../model/vod"
import type { GameDesk } from "../game-desk"
import { deleteFight, pressFight, saveFight } from "./fight-actions"
import { PAUSE_KEY, pauseKeyRefusal, pressPause } from "./pause-actions"
import {
  deleteMoment,
  momentRefusal,
  moveMoment,
  recordObjective,
  recordObjectiveAt,
  saveMoment,
} from "./moment-actions"
import { newMomentRefusal } from "./new-moment"

/** Moments recorded before the tab took teamfights: kills and notes, kept as they were. */
const isEarlier = (event: TimelineEvent) => event.kind === "KILL" || event.kind === "NOTE"

/**
 * The teamfights of a game: the objectives and the bar that starts and ends a fight, or the form of one in their place,
 * over the cards of what is recorded.
 */
export function MomentsTool({ desk }: { desk: GameDesk }) {
  const { entry, view, chapter, playhead, editable, videoId } = desk
  const events = useMemo(() => readTimeline(entry.content), [entry.content])
  const fights = useMemo(() => readFights(entry.content), [entry.content])
  const earlier = useMemo(() => events.filter(isEarlier), [events])
  const placed = videoId !== null && chapter.live
  const now = usePlayheadValue(playhead, (second) => {
    const place = placeAt([chapter], second)
    return place.kind === "play" || place.kind === "pause" ? Math.floor(place.clock) : null
  })
  const select = (id: string, at: number) => {
    desk.onActive(id)
    if (placed) desk.seekGame(at)
  }

  return (
    <div className="esp-two">
      {editable && desk.form ? (
        desk.form.fight ? (
          <FightEditor key={formKey(desk)} desk={desk} events={events} />
        ) : (
          <MomentForm key={formKey(desk)} desk={desk} />
        )
      ) : (
        <div className="esp-fight-top">
          <Pad desk={desk} events={events} />
          {editable && <Fighting desk={desk} next={fights.length + 1} now={now} events={events} />}
        </div>
      )}
      <FightList
        game={view}
        fights={fights}
        events={events}
        now={now}
        activeId={desk.activeId}
        onSelect={(fight) => select(fight.id, fight.fromSeconds)}
        onSelectObjective={(event) => select(event.id, event.at)}
        onEdit={editable ? (fight) => desk.onForm({ fight: { editing: fight } }) : undefined}
        onDelete={editable ? (fight) => deleteFight(desk, fight) : undefined}
        onEditObjective={editable ? (event) => desk.onForm({ editing: event }) : undefined}
        onDeleteObjective={editable ? (event) => deleteMoment(desk, event) : undefined}
        onMoveObjective={editable ? (event, seconds) => moveMoment(desk, event, event.at + seconds) : undefined}
        shareLink={placed ? (second) => desk.shareLink(chapterVideo(chapter, second)) : undefined}
        youtubeLink={placed ? (second) => youtubeWatchUrl(videoId, chapterVideo(chapter, second)) : undefined}
      >
        {earlier.length > 0 && <Earlier desk={desk} events={earlier} now={now} />}
      </FightList>
    </div>
  )
}

/** A form asked for anew, or for another moment or fight, starts empty. */
function formKey({ form }: GameDesk) {
  if (form?.fight) {
    const { editing, refused, from, to } = form.fight
    return `fight-${editing?.id ?? refused?.id ?? `new-${from ?? ""}-${to ?? ""}`}`
  }
  return form?.editing?.id ?? form?.refused?.id ?? `new-${form?.kind ?? ""}-${form?.at ?? ""}-${form?.side ?? ""}`
}

function Pad({ desk, events }: { desk: GameDesk; events: TimelineEvent[] }) {
  const { view, chapter, playhead, editable } = desk
  // Outside its place in a video a game shows everything it has.
  const at = usePlayheadValue(playhead, (second) =>
    chapter.live ? Math.floor(chapterClock(chapter, second)) : Number.MAX_SAFE_INTEGER,
  )
  const refusal = usePlayheadValue(playhead, () => (editable ? momentRefusal(desk) : null))
  const counts = useMemo(() => objectivesAt(events, at), [events, at])
  return (
    <ObjectivePad
      game={view}
      counts={counts}
      refusal={refusal}
      keycaps={!desk.compact}
      onRecord={editable ? (side, objective) => recordObjective(desk, side, objective) : undefined}
      onOther={
        editable
          ? () => {
              const refusal = newMomentRefusal(desk)
              if (refusal) desk.say(refusal)
              else desk.onForm({ kind: "OBJECTIVE" })
            }
          : undefined
      }
    />
  )
}

/** The bar of the fight going on, or of the next one. */
function Fighting({
  desk,
  next,
  now,
  events,
}: {
  desk: GameDesk
  next: number
  now: number | null
  events: TimelineEvent[]
}) {
  const { chapter, playhead, videoId, fightStart, view } = desk
  const refusal = usePlayheadValue(playhead, () => (videoId ? momentRefusal(desk) : null))
  const started = fightStart === null ? null : Math.floor(chapterClock(chapter, fightStart.second))
  const taken = started === null || now === null ? [] : objectivesIn({ fromSeconds: started, toSeconds: now }, events)
  return (
    <FightBar
      number={next}
      clock={videoId ? now : null}
      started={started}
      teams={{ BLUE: view.sides.BLUE.team, RED: view.sides.RED.team }}
      board={fightStart}
      taken={taken}
      refusal={refusal}
      byHand={!videoId}
      keycaps={!desk.compact}
      onPress={() => pressFight(desk)}
      onBoard={(board) => {
        if (fightStart) desk.onFightStart({ ...fightStart, board, guess: null })
      }}
      onCancel={() => desk.onFightStart(null)}
    >
      {videoId && <Pausing desk={desk} />}
    </FightBar>
  )
}

/** The pause of the game: its key, or the line that waits for the game to run again. */
function Pausing({ desk }: { desk: GameDesk }) {
  const { chapter, playhead, pauseStart, entry } = desk
  const now = usePlayheadValue(playhead, Math.floor)
  const refusal = usePlayheadValue(playhead, () => pauseKeyRefusal(desk))
  return (
    <PauseControl
      count={entry.content.timeline?.pauses?.length ?? 0}
      started={pauseStart}
      clock={pauseStart === null ? null : Math.floor(chapterClock(chapter, pauseStart))}
      now={now}
      refusal={refusal}
      keycaps={!desk.compact}
      shortcut={PAUSE_KEY}
      teams={{ BLUE: desk.view.sides.BLUE.team, RED: desk.view.sides.RED.team }}
      side={desk.pauseSide}
      onSide={desk.onPauseSide}
      onPress={() => pressPause(desk)}
      onCancel={() => desk.onPauseStart(null)}
      onList={() => desk.openTool("game", { row: "pauses" })}
    />
  )
}

/** Kills and notes recorded before, out of the way under the fights; they can still be corrected. */
function Earlier({ desk, events, now }: { desk: GameDesk; events: TimelineEvent[]; now: number | null }) {
  const [open, setOpen] = useState(false)
  const { view, lookups, chapter, editable, videoId } = desk
  const placed = videoId !== null && chapter.live
  const videoAt = (second: number) => chapterVideo(chapter, second)
  const kills = events.filter((event) => event.kind === "KILL").length
  const notes = events.length - kills
  const words = [kills && `${kills} hạ gục`, notes && `${notes} khoảnh khắc`].filter(Boolean).join(", ")
  return (
    <div className="mt-4 border-t pt-2">
      <Button
        type="button"
        size="xs"
        variant="ghost"
        aria-expanded={open}
        className="w-full justify-between"
        onClick={() => setOpen(!open)}
      >
        <span className="truncate">Ghi theo cách cũ: {words}</span>
        <ChevronDown aria-hidden className={open ? "rotate-180" : undefined} />
      </Button>
      {open && (
        <MomentList
          game={view}
          events={events}
          lookups={lookups}
          now={now}
          activeId={desk.activeId}
          videoAt={placed ? (event) => videoAt(event.at) : undefined}
          onSelect={(event) => {
            desk.onActive(event.id)
            if (placed) desk.seekGame(event.at)
          }}
          onMove={editable ? (event, seconds) => moveMoment(desk, event, event.at + seconds) : undefined}
          onEdit={editable ? (event) => desk.onForm({ editing: event }) : undefined}
          onDelete={editable ? (event) => deleteMoment(desk, event) : undefined}
          shareLink={placed ? (event) => desk.shareLink(videoAt(event.at)) : undefined}
          youtubeLink={placed ? (event) => youtubeWatchUrl(videoId, videoAt(event.at)) : undefined}
        />
      )}
    </div>
  )
}

/** The clock of the video while the game is placed in it. */
function useVideoClock(desk: GameDesk) {
  const { chapter, playhead } = desk
  const now = usePlayheadValue(playhead, (second) => Math.floor(second))
  const placed = desk.videoId !== null && chapter.live
  return placed
    ? {
        now,
        toVideo: (second: number) => chapterVideo(chapter, second),
        toGame: (second: number) => (second < chapter.start ? null : videoToGame(chapter.sync, second)),
      }
    : undefined
}

function FightEditor({ desk, events }: { desk: GameDesk; events: TimelineEvent[] }) {
  const { view, entry } = desk
  const form = desk.form!.fight!
  const video = useVideoClock(desk)
  const fights = useMemo(() => readFights(entry.content), [entry.content])
  const at = form.editing ? fights.findIndex((fight) => fight.id === form.editing!.id) : -1
  const shown = form.editing ?? form.refused
  // A new fight's start is a video second while the game is placed in its video.
  const began = shown ? shown.fromSeconds : video && form.from !== undefined ? video.toGame(form.from) : form.from
  const before = useMemo(
    () => (began == null ? null : scoreBefore(fights, began, shown?.id)),
    [fights, began, shown?.id],
  )
  const teams = useMemo(
    () => (["BLUE", "RED"] as const).map((side) => [view.sides[side].team.shortName, view.sides[side].team.name]),
    [view.sides],
  )
  return (
    <FightForm
      game={view}
      number={at >= 0 ? at + 1 : fights.length + 1}
      video={video}
      knownDuration={view.durationSeconds}
      start={{ from: form.from, to: form.to, board: form.board }}
      editing={form.editing}
      refused={form.refused}
      events={events}
      shorts={{ tournamentId: desk.tournamentId, day: desk.matchDay, teams }}
      scoreBefore={before}
      onSeek={video ? (second) => desk.seekGame(second) : undefined}
      onAddObjective={(side, objective, at) => recordObjectiveAt(desk, side, objective, at)}
      onRemoveObjective={(event) => deleteMoment(desk, event)}
      onSave={(fight) => saveFight(desk, fight, form.editing ?? null)}
      onCancel={() => desk.onForm(null)}
    />
  )
}

function MomentForm({ desk }: { desk: GameDesk }) {
  const { view, chapter, entry } = desk
  const form = desk.form!
  const events = useMemo(() => readTimeline(entry.content), [entry.content])
  const video = useVideoClock(desk)
  return (
    <EventComposer
      game={view}
      at={video ? chapterClock(chapter, video.now) : 0}
      video={video}
      knownDuration={view.durationSeconds}
      items={desk.items}
      itemIcon={desk.lookups.itemIcon}
      editing={form.editing}
      refused={form.refused}
      initialKind={form.kind}
      start={{ videoSecond: form.at, side: form.side }}
      snapshotsFor={(seat) => view.snapshots[seat]}
      events={events}
      onSave={(event) => saveMoment(desk, event, form.editing ?? null)}
      onCancel={() => desk.onForm(null)}
    />
  )
}
