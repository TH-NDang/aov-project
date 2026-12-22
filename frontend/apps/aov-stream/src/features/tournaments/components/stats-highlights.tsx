import { useMemo, type ReactNode } from "react"
import { closeSeries, pairRecords, sidesOf, teamHeroRecords, trends } from "../../../lib/facts-model"
import { factRoom, isTelling, splitStacks, type FactRoom } from "../../../lib/highlights"
import { useWidth } from "../../../lib/use-width"
import { COMEBACKS, FactComebacks } from "./fact-comebacks"
import { FactLengths } from "./fact-lengths"
import { FactRecords } from "./fact-records"
import { FactSides } from "./fact-sides"
import { FactTrends, TRENDS } from "./fact-trends"
import type { StatsData } from "./stats-data"
import "./stats-highlights.css"

/** Records of heroes with a team that are told. */
const TEAM_RECORDS = 4

/**
 * A fact with about how tall it stands, in pixels, so that two stacks of them end about level; `alone` is how it stands
 * across the row where it is the only fact of its group.
 */
type Fact = { key: string; height: number; node: ReactNode; alone?: ReactNode }

/** The height of a fact of some lines: its heading, then the lines. */
const tall = (lines: number, height: number) => 42 + lines * height
const sum = (counts: number[]) => counts.reduce((total, count) => total + count, 0)

/** The kinds of facts the statistics tell, each in its group: of the heroes, or of the games. */
export type FactKind = "heroes" | "games"

/** What the heroes of the games counted are remembered by, in the order it is read. */
function heroFacts(data: StatsData): (Fact | false)[] {
  const { feed, whole, period, records } = data
  const games = feed.games.length
  const told = {
    teams: teamHeroRecords(feed, TEAM_RECORDS).filter((record) => !record.playerId && isTelling(record)),
    pairs: pairRecords(records, "with", games).filter(isTelling),
    duels: pairRecords(records, "against", games).filter(isTelling),
  }
  const groups = [told.teams, told.pairs, told.duels].map((group) => group.length).filter(Boolean)
  // A part of the competition has no parts of its own to compare.
  const changes = period ? null : trends(whole)
  const ways = changes ? [changes.up, changes.down].map((way) => Math.min(way.length, TRENDS)).filter(Boolean) : []
  return [
    groups.length > 0 && {
      key: "records",
      // Each kind of pair stands under its name where there is more than one.
      height: tall(sum(groups), 56) + (groups.length > 1 ? groups.length * 30 : 0),
      node: <FactRecords data={data} records={told} />,
      alone: <FactRecords data={data} records={told} wide />,
    },
    !!changes && {
      key: "trends",
      height: tall(sum(ways), 48) + ways.length * 38 + 46,
      node: <FactTrends data={data} trends={changes} />,
    },
  ]
}

/** What the games counted are remembered by: the sides, their lengths, the series turned around. */
function gameFacts(data: StatsData, room: FactRoom): (Fact | false)[] {
  const { feed, whole } = data
  const sides = sidesOf(feed, whole)
  const turned = closeSeries(feed)
  return [
    sides.blue + sides.red > 0 && { key: "sides", height: 290, node: <FactSides data={data} sides={sides} /> },
    feed.games.some((game) => game.seconds) && {
      key: "lengths",
      height: room === "wide" ? 430 : 600,
      node: <FactLengths data={data} />,
    },
    turned.length > 0 && {
      key: "comebacks",
      // Folded to its first lines and the button, unless one more line is all it holds.
      height: turned.length > COMEBACKS + 1 ? tall(COMEBACKS, 45) + 40 : tall(turned.length, 45),
      node: <FactComebacks data={data} comebacks={turned} />,
    },
  ]
}

const factsOf = (data: StatsData, room: FactRoom, kind: FactKind) =>
  (kind === "heroes" ? heroFacts(data) : gameFacts(data, room)).filter((fact) => fact !== false)

/** Whether the games counted have anything of their own to tell: their sides, their lengths or a comeback. */
export const gamesTell = (data: StatsData) => factsOf(data, "column", "games").length > 0

/** The places of the facts: on a phone one column, else two stacks that end about level. */
function stacksOf(facts: Fact[], room: FactRoom): Fact[][] {
  if (room === "column") return [facts]
  return splitStacks(facts.map(({ height }) => height)).map((stack) => stack.map((at) => facts[at]!))
}

/**
 * What the heroes or the games counted are remembered by: each fact a part of its group, in two stacks so that a tall
 * one leaves no hole beside a short one. A fact that can stand across the row does where it is the only one.
 */
export function StatsHighlights({ data, kind }: { data: StatsData; kind: FactKind }) {
  const { ref, width } = useWidth<HTMLDivElement>()
  const room = width ? factRoom(width) : null
  // Whether there are any is known before the room is measured; only their heights wait for it.
  const facts = useMemo(() => factsOf(data, room ?? "column", kind), [data, room, kind])
  if (!facts.length) return null
  const alone = facts.length === 1 && room && room !== "column" ? facts[0]!.alone : undefined
  return (
    <div ref={ref} className="tn-highlights">
      {alone ? (
        <div className="tn-highlights-alone">{alone}</div>
      ) : (
        room && (
          <div className="tn-highlights-stacks">
            {stacksOf(facts, room).map(
              (stack, at) =>
                stack.length > 0 && (
                  <div key={at}>
                    {stack.map(({ key, node }) => (
                      <div key={key}>{node}</div>
                    ))}
                  </div>
                ),
            )}
          </div>
        )
      )}
    </div>
  )
}
