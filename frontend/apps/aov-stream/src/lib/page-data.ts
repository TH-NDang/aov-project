import { matchPath } from "react-router"
import type { QueryClient } from "@tanstack/react-query"
import { entityPageQuery, pageByAddressQuery, pageByIdQuery } from "./community-queries"
import { feedVideoQuery, videosAfterQuery } from "./feed-queries"
import {
  competitionQuery,
  personCompetitionsQuery,
  playerCompetitionsQuery,
  teamCompetitionsQuery,
} from "./tournament-api"

type Ask = (client: QueryClient, params: Record<string, string | undefined>) => unknown

/**
 * What each page reads before it can show anything, asked for when a link to it is about to be opened. A team or a
 * player with a published page opens that page instead, so its page is asked for as well once it is known.
 */
const READS: [string, Ask][] = [
  ["/competitions/:id", (client, { id = "" }) => client.prefetchQuery(competitionQuery(id))],
  ["/competitions/:id/matches/:matchKey", (client, { id = "" }) => client.prefetchQuery(competitionQuery(id))],
  [
    "/teams/:id",
    (client, { id = "" }) => {
      void client.prefetchQuery(teamCompetitionsQuery(id))
      return followPage(client, client.fetchQuery(entityPageQuery("TEAM", id)))
    },
  ],
  [
    "/players/:id",
    (client, { id = "" }) => {
      void client.prefetchQuery(playerCompetitionsQuery(id))
      return followPage(client, client.fetchQuery(entityPageQuery("PLAYER", id)))
    },
  ],
  [
    "/people/:id",
    (client, { id = "" }) => {
      void client.prefetchQuery(personCompetitionsQuery(id))
      return followPage(client, client.fetchQuery(pageByIdQuery(id)))
    },
  ],
  ["/pages/:code", (client, { code = "" }) => client.prefetchQuery(pageByAddressQuery(code))],
  [
    "/videos/:id",
    (client, { id = "" }) => {
      void client.prefetchQuery(videosAfterQuery(id))
      return client.prefetchQuery(feedVideoQuery(id))
    },
  ],
]

/** The page a team, player or person opens in place of theirs, under the address that page is read by. */
const followPage = (client: QueryClient, page: Promise<{ code: string }>) =>
  page.then(
    ({ code }) => client.prefetchQuery(pageByAddressQuery(code)),
    () => undefined,
  )

/** Asks for the data of the page at `address`, for a page that reads any; what is still fresh is not asked again. */
export function prefetchPageData(client: QueryClient, address: string) {
  for (const [path, ask] of READS) {
    const match = matchPath(path, address)
    if (match) return void ask(client, match.params)
  }
}
