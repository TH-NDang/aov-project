import { useState, type KeyboardEvent } from "react"
import { Check } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { formatClock, lengthWords, parseClock } from "@/lib/clock"
import { usePlayheadValue } from "../../components/game/use-playhead"
import { readClock, stillChange } from "../../model/clock-sync"
import { atVideo } from "../../model/game-times"
import { chapterClock } from "../../model/series-vod"
import type { GameDesk } from "../game-desk"
import { Row } from "./game-tool-row"

/** Up to this clock a difference is a misplaced 0:00 rather than a pause: the broadcast comes in late, not the game. */
const EARLY = 60

/**
 * The clock the game shows on screen, read at the video where it stands. The broadcast may come into a game when its
 * clock already says 0:15, and the game may stand still while the video runs: what is typed places 0:00 for the first,
 * and records a pause for the second. Until something is typed the field shows, faint, the clock that is recorded.
 */
export function ClockRow({
  desk,
  refusal,
  onStart,
}: {
  desk: GameDesk
  /** Why 0:00 may not stand at a video second; null when it may. */
  refusal: (second: number) => string | null
  onStart: (second: number) => Promise<boolean>
}) {
  const { chapter, playhead } = desk
  const [typed, setTyped] = useState("")
  const now = usePlayheadValue(playhead, Math.floor)
  const shown = typed.trim() ? parseClock(typed) : null
  const reading = shown === null ? null : readClock(chapter, now, shown)
  const recorded = chapter.live && now >= chapter.start ? formatClock(chapterClock(chapter, now)) : "phút:giây"
  // A late broadcast is behind on 0:00 only by seconds; later on, a clock behind is a game that stood still.
  const pauseFirst = !!reading?.stillFor && reading.shown > EARLY

  // Each reading is taken at the second the video stands at when it is written, not when it was typed.
  const at = () => readClock(chapter, desk.markNow() ?? now, shown ?? 0)
  const done = (saved: boolean) => saved && setTyped("")
  const place = () => void onStart(at().start).then(done)
  const still = () => {
    const { stillFor } = at()
    if (stillFor) void desk.record(stillChange(desk.chapter, shown ?? 0, stillFor)).then(done)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation()
      setTyped("")
    }
    if (event.key !== "Enter" || !reading || reading.recorded === reading.shown) return
    event.preventDefault()
    if (pauseFirst) still()
    else place()
  }

  return (
    <Row
      label="Đồng hồ game"
      value={
        <Input
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          onKeyDown={onKeyDown}
          className="esp-num h-8 w-20 px-1 text-center placeholder:text-sm"
          inputMode="numeric"
          placeholder={recorded}
          aria-label="Đồng hồ trên màn hình"
          title="Gõ đồng hồ game đang hiện trên video"
          aria-invalid={!!typed.trim() && shown === null}
        />
      }
      acts={!reading && <span className="esp-gt-none text-xs">Gõ giờ trên màn hình</span>}
      under={
        reading && (
          <Reading
            reading={reading}
            live={chapter.live}
            refused={refusal(reading.start)}
            pauseFirst={pauseFirst}
            onPlace={place}
            onStill={still}
          />
        )
      }
    />
  )
}

/** What a typed clock means, and the one or two ways to make the record agree with it; the first is what Enter does. */
function Reading({
  reading,
  live,
  refused,
  pauseFirst,
  onPlace,
  onStill,
}: {
  reading: ReturnType<typeof readClock>
  /** The game has a 0:00 already, which is then moved. */
  live: boolean
  /** Why 0:00 may not go where the clock places it. */
  refused: string | null
  pauseFirst: boolean
  onPlace: () => void
  onStill: () => void
}) {
  const { shown, recorded, start, stillFor } = reading
  if (recorded === shown)
    return (
      <span className="esp-gt-line text-muted-foreground">
        <Check size={14} aria-hidden /> Khớp với mốc vào trận.
      </span>
    )
  const place = (
    <Button
      key="place"
      type="button"
      size="xs"
      variant={pauseFirst ? "outline" : "secondary"}
      className="aria-disabled:opacity-50"
      aria-label={`Đặt lúc vào trận ở ${atVideo(start)}`}
      aria-disabled={refused ? true : undefined}
      title={refused ?? undefined}
      onClick={onPlace}
    >
      {live ? "Dời vào trận" : "Vào trận"} {atVideo(start)}
    </Button>
  )
  const still = stillFor !== null && (
    <Button key="still" type="button" size="xs" variant={pauseFirst ? "secondary" : "outline"} onClick={onStill}>
      Tạm dừng {lengthWords(stillFor)} ở {formatClock(shown)}
    </Button>
  )
  return (
    <div role="status" className="grid gap-1.5">
      <span className="text-muted-foreground">
        {recorded === null
          ? `0:00 của ván ở ${atVideo(start)}.`
          : `Mốc đang cho ${formatClock(recorded)}, ${recorded > shown ? "nhanh" : "chậm"} ${Math.abs(recorded - shown)} giây.`}
      </span>
      <span className="esp-gt-line">{pauseFirst ? [still, place] : [place, still]}</span>
      {refused && !pauseFirst && <span className="text-xs text-destructive">{refused}</span>}
    </div>
  )
}
