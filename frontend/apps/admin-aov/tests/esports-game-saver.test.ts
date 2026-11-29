import assert from "node:assert/strict"
import { test } from "node:test"
import { QueryClient } from "@tanstack/react-query"
import type { DocumentView, GameContent } from "@aov/community-contracts"
import { tournamentKeys } from "../src/features/tournaments/api/tournament-api"
import { withSavedGame } from "../src/features/esports/data/use-game-saver"

const game = (id: string, version: number) =>
  ({ id, version, content: { number: 1 } }) as unknown as DocumentView<GameContent>

test("a saved game takes the place of its older copy in every list of games, and other views stay as they are", () => {
  const client = new QueryClient()
  const list = [game("g1", 1), game("g2", 1)]
  const roles = { items: { "item-1": "CORE" } }
  const patches = [{ gameId: "g1", source: "STAGE" }]
  client.setQueryData(tournamentKeys.seriesGames("me", "s1"), list)
  client.setQueryData(tournamentKeys.buildRoles("me", "hero"), roles)
  client.setQueryData(tournamentKeys.gamePatches("me", "t1"), patches)

  const saved = game("g1", 2)
  // The roles of items are kept under "games" too; replacing the game there once threw "rows.map is not a function".
  assert.doesNotThrow(() =>
    client.setQueriesData<unknown>({ queryKey: tournamentKeys.kind("games") }, (rows: unknown) =>
      withSavedGame(rows, saved),
    ),
  )
  assert.deepEqual(client.getQueryData(tournamentKeys.seriesGames("me", "s1")), [saved, list[1]])
  assert.equal(client.getQueryData(tournamentKeys.buildRoles("me", "hero")), roles)
  assert.equal(client.getQueryData(tournamentKeys.gamePatches("me", "t1")), patches, "a list without the game is kept")
})
