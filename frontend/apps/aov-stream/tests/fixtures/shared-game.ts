import type { Fight, Participant, PublishedGame } from "@aov/community-contracts"
import { catalogOf, participant, reference } from "./loadout.ts"

const fight = (id: string, from: number, to: number, known: Partial<Fight>): Fight => ({
  id,
  fromSeconds: from,
  toSeconds: to,
  highlight: false,
  ...known,
})

/**
 * Game 3 of team a against team b as the API publishes it: b is blue and wins after 26:21. Player p1 of a is known with
 * a build; the red support has no name. Fights began at 404 (b took two lives for one) and 1533 (even), and the board
 * of the last one is the game's.
 */
export function sharedGameOf({ mid = {}, number = 3 }: { mid?: Partial<Participant>; number?: number } = {}) {
  return {
    id: `game-${number}`,
    publishedAt: "2026-07-11T14:00:00Z",
    content: {
      seriesId: "series",
      number,
      durationSeconds: 1581,
      winner: "BLUE",
      mvpPlayerId: null,
      sides: [
        { side: "BLUE", teamId: "b", bans: [], participants: [participant({ lane: "MID", playerId: "p2" })] },
        {
          side: "RED",
          teamId: "a",
          bans: [],
          participants: [
            participant({
              lane: "MID",
              playerId: "p1",
              hero: { id: "yue" },
              spell: { id: "toc-bien" },
              build: [{ item: { id: "giay" } }, { item: { id: "kiem" } }],
              ...mid,
            }),
            participant({ lane: "SUPPORT", hero: { id: "alice" } }),
          ],
        },
      ],
      draft: { turns: [] },
      timeline: {
        pauses: [],
        events: [{ id: "e1", kind: "OBJECTIVE", objective: "ABYSSAL_DRAGON", atSeconds: 415, side: "RED" }],
        fights: [
          fight("f1", 404, 420, {
            ...{ favoured: "BLUE", place: "hang-rong", blueKills: 2, redKills: 1, blueScore: 3, redScore: 1 },
          }),
          fight("f2", 1533, 1560, {
            ...{ favoured: null, blueKills: 1, redKills: 1, blueScore: 11, redScore: 8 },
          }),
        ],
      },
    },
    teams: { a: { name: "Đội A", shortName: "AAA" }, b: { name: "Đội B", shortName: "BBB" } },
    players: { p1: { nickname: "SLEEPY" }, p2: { nickname: "FAILURE" } },
    catalog: catalogOf({
      heroes: [reference("yue", null, "Yue"), reference("alice", null, "Alice"), reference("airi", null, "Airi")],
      items: [reference("giay", 1, "Giày"), reference("kiem", 3, "Kiếm")],
      spells: [reference("toc-bien", null, "Tốc biến")],
    }),
    series: { tournamentId: "cup", teamAId: "a", teamBId: "b", bestOf: 7, name: "Chung kết tổng" },
    tournament: { name: "Giải <thử>" },
  } as unknown as PublishedGame
}
