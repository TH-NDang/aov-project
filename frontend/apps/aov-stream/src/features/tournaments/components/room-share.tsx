import { pageLink, type SharedChoice } from "@aov/ui/components/share-link"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShareButton, streamLink } from "../../../components/stream-share-button"
import { watch } from "../../../components/watch-session"
import { clock } from "../../../lib/tournament-model"
import { fightOn } from "../../../lib/watch-place"
import { shareOf, watchHref } from "../../../lib/watch-routes"
import type { WatchMatch } from "../../../lib/watch-types"
import { gameWords, videoClock } from "../../../lib/watch-words"
import { useMomentLink } from "./moment-share"

/**
 * Shares what is being watched: the match, the game the video is in, the teamfight it shows, or the second it stands at.
 * The panel opens on the second once the video has played, and on the match before. Of a stream that is on, whose
 * seconds its recording will not have, only the match.
 */
export function RoomShare({ match, words = false }: { match: WatchMatch; words?: boolean }) {
  const { text } = useStreamLocale()
  const linkTo = useMomentLink()
  const choices = (): SharedChoice[] => {
    const view = watch.view()
    const whole: SharedChoice = {
      name: text("Cả trận", "The match"),
      link: pageLink(streamLink(match.href)),
    }
    if (match.live && match.story.level !== "TIMED") return [whole]
    const at = shareOf(view)
    const chapter = match.story.chapters.find(({ number }) => number === at.game)
    const list = [whole]
    const own = chapter && linkTo(chapter.game, { game: chapter.number })
    if (chapter && own) list.push({ name: gameWords(chapter.number, text), link: own })
    const fight = fightOn(view.place)
    if (chapter && fight)
      list.push({
        name: text(`Giao tranh ${fight.number}`, `Fight ${fight.number}`),
        link: linkTo(chapter.game, { game: chapter.number, fight: fight.from }),
      })
    if (chapter && at.at != null)
      list.push({
        name:
          at.at < 0 ? text("Từ lúc cấm chọn", "From the draft") : text(`Từ ${clock(at.at)}`, `From ${clock(at.at)}`),
        link: linkTo(chapter.game, { game: chapter.number, at: at.at }),
      })
    else if (at.second)
      list.push({
        name: text(`Từ ${videoClock(at.second)}`, `From ${videoClock(at.second)}`),
        link: { ...(own ?? whole.link), url: streamLink(watchHref(match.seriesId, at)) },
      })
    if (!view.cued) list.at(-1)!.first = true
    return list
  }
  return <StreamShareButton link={choices} className="tn-room-icon" worded={words} size={18} />
}
