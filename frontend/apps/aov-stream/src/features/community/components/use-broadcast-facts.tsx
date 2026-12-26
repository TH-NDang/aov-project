import { roughAgo } from "../../../components/community-ui"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { matchTimeText } from "../../../lib/match-time"
import { useNow } from "../../../lib/use-now"
import { compactCount } from "../model/channel-model"

/** What is said of a broadcast in place of a video's age and views: since when it is on and who follows it, or when it is due. */
export function useBroadcastFacts({
  startsAt,
  viewers,
  due = false,
}: {
  startsAt: string | null
  viewers: number | null
  due?: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const now = useNow()
  // It ends a phrase here, so a day it names ("Yesterday") takes a small letter.
  const ago = startsAt && roughAgo(startsAt, now, languageTag).replace(/^\p{Lu}/u, (letter) => letter.toLowerCase())
  const when =
    startsAt &&
    (due
      ? text(
          `Phát lúc ${matchTimeText(Date.parse(startsAt), timeZone, now, languageTag)}`,
          `Starts at ${matchTimeText(Date.parse(startsAt), timeZone, now, languageTag)}`,
        )
      : text(`Bắt đầu ${ago}`, `Started ${ago}`))
  const count = viewers === null ? null : compactCount(viewers, languageTag)
  return [
    when && { key: "when", icon: <StreamIcon name="clock" size={13} />, value: when },
    count !== null && {
      key: "viewers",
      icon: <StreamIcon name="eye" size={13} />,
      value: text(`${count} người đang xem`, `${count} watching`),
    },
  ]
}
