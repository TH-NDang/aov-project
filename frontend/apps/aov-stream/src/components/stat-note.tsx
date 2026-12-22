import type { PlayerPeers } from "@aov/community-contracts"
import { gamesText } from "../lib/feed-words"
import { peersText, peersTold } from "../lib/standing"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"

/** The players of the lane a player is set against, counted, with who they are in a tip. */
export function PeersCount({ peers }: { peers: PlayerPeers }) {
  const { text } = useStreamLocale()
  const { label, line } = peersTold(peers, text)
  return (
    <Tip label={label} line={line}>
      <span className="hub-told">{peersText(peers, text)}</span>
    </Tip>
  )
}

/**
 * What the numbers of a player rest on, in small letters beside their heading: the games read when they ended, where
 * not all were, and the players of the lane they are set against. Each count tells more when it is pointed at or tapped.
 */
export function StatNote({
  what,
  read,
  games,
  peers,
}: {
  /** The numbers that come from the games read. */
  what: string
  read: number
  games: number
  peers?: PlayerPeers | null
}) {
  const { text, languageTag } = useStreamLocale()
  const some = read > 0 && read < games
  if (!some && !peers) return null
  const [own, all] = [gamesText(read, text, languageTag), gamesText(games, text, languageTag)]
  return (
    <small>
      {some && (
        <>
          {text(`${what} từ `, `${what} from `)}
          <Tip
            label={text(
              `${read.toLocaleString(languageTag)} trong ${all} có số cuối ván`,
              `${read.toLocaleString(languageTag)} of ${all} have end of game numbers`,
            )}
            line={text(
              "Đọc từ màn hình kết thúc ván, ván chưa có thì không tính",
              "Read off the end screens; games without one are left out",
            )}
          >
            <span className="hub-told">{own}</span>
          </Tip>
        </>
      )}
      {some && peers && ", "}
      {peers && (
        <>
          {text("so với ", "vs ")}
          <PeersCount peers={peers} />
        </>
      )}
    </small>
  )
}
