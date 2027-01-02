import { useLocation, useNavigate } from "react-router"
import type { PublishedGame } from "@aov/community-contracts"
import { readWatch, WATCH_KEYS } from "../../../lib/watch-routes"

/**
 * What the address of a game's page names of it: a player whose build it is a link to, or a teamfight. `forget` takes
 * it out of the address, once the reader has closed what it opened.
 */
export function useNamed(game: PublishedGame) {
  const { pathname, search, state } = useLocation()
  const navigate = useNavigate()
  const named = readWatch(search)
  const own = named?.game === game.content.number ? named : null
  const forget = () => {
    const query = new URLSearchParams(search)
    for (const key of WATCH_KEYS) query.delete(key)
    void navigate({ pathname, search: query.toString() }, { replace: true, state, preventScrollReset: true })
  }
  return { player: own?.player, fight: own?.fight, forget }
}
