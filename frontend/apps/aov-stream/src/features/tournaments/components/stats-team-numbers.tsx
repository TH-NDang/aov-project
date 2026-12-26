import { useMemo } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Abbr } from "../../../components/abbr"
import { HeadingHelp } from "../../../components/heading-help"
import { useStreamLocale } from "../../../components/stream-locale"
import { clubOrder } from "../../../lib/club-model"
import { teamRecords, teamTally } from "../../../lib/team-draft-model"
import { figureCounts, figureHead } from "../../../lib/team-figure-words"
import { byTeamFigure, teamField, type TeamFigure as Figure } from "../../../lib/team-figures"
import { readTeamsOrder, TEAMS_ORDERS, teamsHref } from "../../../lib/teams-view"
import { NumberBar, NumberRow, NumberTable } from "./number-table"
import { OrderMenu } from "./order-menu"
import type { StatsData } from "./stats-data"
import { TeamFigure } from "./team-figure"
import { useReadNote } from "./use-read-note"
import { TeamWho } from "./who"
import "./stats-numbers.css"

/** Columns of a phone, the one the list is ordered by among them. */
const PHONE_COLUMNS = 3

/**
 * Every team of the games counted with what the end screens of its games add up to, in the panel over the statistics;
 * `params` are those of its address. Teams with too few games for a figure stand after the others.
 */
export function StatsTeamNumbers({ data, params }: { data: StatsData; params: URLSearchParams }) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const { view, feed, period } = data
  const by = readTeamsOrder(params)
  const records = useMemo(() => clubOrder(view, teamRecords(feed), period), [view, feed, period])
  const results = useMemo(() => new Map(records.map((record) => [record.teamId, teamTally(record)])), [records])
  const field = useMemo(() => teamField(records), [records])
  const members = useMemo(() => byTeamFigure(field.members, by), [field, by])
  const note = useReadNote(data)
  const shown = compact ? [by, ...TEAMS_ORDERS.filter((figure) => figure !== by)].slice(0, PHONE_COLUMNS) : TEAMS_ORDERS
  const columns = shown.map((figure) => ({
    key: figure,
    head: <Abbr short={figureHead(figure, text)} long={figureCounts(figure, text)} quiet />,
    ordered: figure === by,
  }))
  const record = (teamId: string) => {
    const { wins, losses } = results.get(teamId)!
    return text(`thắng ${wins}, thua ${losses}`, `won ${wins}, lost ${losses}`)
  }
  return (
    <div className="tn-numbers-part">
      <h2 className="sr-only">{text("Các đội", "Teams")}</h2>
      <NumberBar
        note={
          <>
            {figureCounts(by, text)}
            <HeadingHelp>{note}</HeadingHelp>
          </>
        }
      >
        <OrderMenu
          orders={TEAMS_ORDERS.map((figure) => ({ key: figure, name: figureHead(figure, text) }))}
          by={by}
          href={(figure) => teamsHref(view.id, figure, period?.key)}
        />
      </NumberBar>
      <NumberTable
        label={text("Số liệu các đội", "Teams in numbers")}
        first={text("Đội", "Team")}
        long
        columns={columns}
      >
        {members.map((member) => (
          <NumberRow
            key={member.teamId}
            who={<TeamWho data={data} teamId={member.teamId} note={record(member.teamId)} />}
            columns={columns}
            cell={(key) => <TeamFigure member={member} figure={key as Figure} />}
          />
        ))}
      </NumberTable>
    </div>
  )
}
