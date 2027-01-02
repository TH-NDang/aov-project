import { useCallsOn } from "../../../components/objective-call"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { watch } from "../../../components/watch-session"
import { callSwitch } from "../../../lib/objective-calls"
import type { WatchMatch } from "../../../lib/watch-types"
import { lengthRows } from "../../../lib/watch-words"
import { WatchLengths } from "./watch-lengths"
import "./watch-options.css"

/** Turns the reminders of the big monsters on or off; only a timed match has a clock to call them by. */
function Reminders() {
  const { text } = useStreamLocale()
  const on = useCallsOn()
  return (
    <label>
      <input type="checkbox" checked={on} onChange={(event) => callSwitch.set(event.target.checked)} />
      <span>
        <b>{text("Nhắc khi rồng, Caesar xuất hiện", "Say when a dragon or the Dark Slayer appears")}</b>
        <small>
          {text("Một dòng chữ hiện lên vài giây đúng lúc đó", "A line of words shows for a few seconds at that moment")}
        </small>
      </span>
    </label>
  )
}

/** How a match is watched: how much of it, what is said on the way, and the keys where there is a keyboard. */
export function WatchOptions({ match }: { match: WatchMatch }) {
  const { text } = useStreamLocale()
  const failed = useWatch((view) => view.failure != null)
  const lengths = !failed && lengthRows(match, text).length > 0
  return (
    <section className="tn-room-options" aria-label={text("Cách xem", "Viewing options")}>
      {lengths && (
        <>
          <h3>{text("Xem phần nào của trận", "What to watch of the match")}</h3>
          <WatchLengths match={match} />
        </>
      )}
      {match.story.level === "TIMED" && <Reminders />}
      <button type="button" className="tn-room-options-keys" onClick={() => watch.show("KEYS")}>
        {text("Phím tắt", "Shortcuts")}
        <kbd>?</kbd>
      </button>
    </section>
  )
}
