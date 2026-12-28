import type { OtherGame } from "@aov/community-contracts"
import { OTHER_GAMES } from "../lib/other-games"
import { StreamCircuitMark } from "./stream-circuit-mark"
import "./game-mark.css"

/** The game a tournament belongs to, by its emblem and its name; nothing for one of Arena of Valor, as most are. */
export function GameMark({ game, short }: { game?: OtherGame | null; short?: boolean }) {
  if (!game) return null
  const { name, short: tag, mark } = OTHER_GAMES[game]
  return (
    <span className="hub-game">
      <i aria-hidden="true">
        <StreamCircuitMark mark={mark} />
      </i>
      {short ? tag : name}
    </span>
  )
}
