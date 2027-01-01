import type { ComponentType } from "react"
import { gameIcon } from "@aov/ui/components/game-icons"
import { EXPLORE_NAME, inExplorePlace, inTournamentPlace } from "../lib/people-lists"

export type MainPlace = {
  to: string
  /** In Vietnamese and English. */
  name: readonly [string, string]
  Icon: ComponentType<{ size: number }>
  /** Whether an address belongs to it. */
  holds: (path: string) => boolean
}

/** A compass drawn for the bar: the rays and the double needle of the one in Game Icons run together at its size. */
function Compass({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <path
        fillRule="evenodd"
        d="M12 1.6a10.4 10.4 0 1 0 0 20.8 10.4 10.4 0 0 0 0-20.8Zm0 2.3a8.1 8.1 0 1 1 0 16.2 8.1 8.1 0 0 1 0-16.2ZM17.2 6.8 13.9 13.9 6.8 17.2 10.1 10.1ZM12 10.7a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Z"
      />
    </svg>
  )
}

/**
 * The main places, the same in the bar of a wide screen and the one at the bottom of a phone: what there is to see and
 * whom to follow, and the competitions, which game lookup and the teams belong to.
 */
export const MAIN_PLACES: readonly MainPlace[] = [
  { to: "/", name: EXPLORE_NAME, Icon: Compass, holds: inExplorePlace },
  {
    to: "/competitions",
    name: ["Giải đấu", "Tournaments"],
    Icon: gameIcon("trophy-cup"),
    holds: inTournamentPlace,
  },
]
