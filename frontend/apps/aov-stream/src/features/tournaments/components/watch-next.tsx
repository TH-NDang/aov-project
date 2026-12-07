import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { watch } from "../../../components/watch-session"
import type { Chapter } from "../../../lib/watch-types"
import { videoClock } from "../../../lib/watch-words"
import { RoomGo, RoomPress } from "./watch-icon"
import "./watch-next.css"

/** The way to the next game, which comes by itself once it is counted down. */
function Onward({ next }: { next: Chapter }) {
  const { text } = useStreamLocale()
  const left = useWatch((view) => (view.place?.left == null ? null : Math.ceil(view.place.left)))
  const count = useWatch((view) => view.count)
  const rest = left == null ? null : text(`còn nghỉ ${videoClock(left)}`, `${videoClock(left)} of break left`)
  return (
    <div className="tn-room-onward">
      <RoomGo
        icon="skip"
        note={count ? text(`sau ${count.seconds} giây`, `in ${count.seconds} s`) : rest}
        // The line runs to the end of the second that is counted.
        done={count ? (count.of - count.seconds + 1) / count.of : undefined}
        onClick={() => watch.skip()}
      >
        {text(`Tới ván ${next.number}`, `To game ${next.number}`)}
      </RoomGo>
      {count && (
        <RoomPress kind="stay" onClick={() => watch.stay()}>
          {text("Xem phần nghỉ", "Watch the break")}
        </RoomPress>
      )}
    </div>
  )
}

/** Between two games, under how the last one ended: the way on to the next. */
export function WatchBreak({ chapter }: { chapter: Chapter }) {
  const { text } = useStreamLocale()
  const next = useWatch((view) => view.place?.next ?? null)
  const untimed = chapter.number + 1
  return (
    <div className="tn-room-next">
      {next ? (
        <Onward next={next} />
      ) : (
        <p className="tn-room-note">
          {text(`Ván ${untimed} chưa có mốc trên video.`, `Game ${untimed} is not timed on the video.`)}
        </p>
      )}
    </div>
  )
}
