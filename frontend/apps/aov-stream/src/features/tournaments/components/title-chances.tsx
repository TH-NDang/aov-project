import type { CSSProperties } from "react"
import { useQuery } from "@tanstack/react-query"
import type { CompetitionView } from "@aov/community-contracts"
import { EntityPageLink, EntityPicture } from "../../../components/go-link"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { matchUnderway } from "../../../lib/competition-model"
import { titleRace, toldPoints } from "../../../lib/forecast-model"
import type { CompetitionMatch } from "../../../lib/match-model"
import { forecastsQuery } from "../../../lib/tournament-api"
import { useNow } from "../../../lib/use-now"
import { Section } from "./section"
import "./title-chances.css"

/** How often the chances are asked for again while a match is on, each game of which changes them. */
const IN_PLAY_READ_MS = 5 * 60_000

type Race = ReturnType<typeof titleRace>

/**
 * A team of the race: one bar holds both chances, that of the final behind that of the title, since a team wins only a
 * final it plays.
 */
function Team({ view, team, decided }: { view: CompetitionView; team: Race["teams"][number]; decided: boolean }) {
  const { text } = useStreamLocale()
  const { name, shortName, logoUrl, logoDarkUrl } = view.content.teams[team.teamId] ?? {}
  const full = name || text("Đội chưa có thông tin", "No team information yet")
  const bar = { "--title": `${team.title * 100}%`, "--final": `${team.finalist * 100}%` } as CSSProperties
  return (
    <tr>
      <th scope="row">
        <span className="tn-title-chances-team">
          <EntityPicture kind="TEAM" id={team.teamId}>
            <StreamImage src={logoUrl} darkSrc={logoDarkUrl} logo name={full} />
          </EntityPicture>
          <EntityPageLink kind="TEAM" id={team.teamId} name={full} plain>
            {shortName || full}
          </EntityPageLink>
          <span className="tn-title-chances-bar" style={bar} aria-hidden="true">
            {!decided && <i data-part="final" />}
            <i data-part="title" />
          </span>
        </span>
      </th>
      {!decided && (
        <td data-col="final">
          {team.through ? (
            <>
              <StreamIcon name="check" size={16} />
              <span className="sr-only">{text("Đã vào chung kết", "In the final")}</span>
            </>
          ) : (
            toldPoints(team.finalPoints)
          )}
        </td>
      )}
      <td data-col="title">{toldPoints(team.titlePoints)}</td>
    </tr>
  )
}

/**
 * How likely each team still in a competition is to win it, from the strength of the teams and the way each has left
 * through the bracket. Nothing stands here before the bracket is drawn, and once the title is won.
 */
export function TitleChances({ view, matches }: { view: CompetitionView; matches: CompetitionMatch[] }) {
  const { text } = useStreamLocale()
  const now = useNow()
  const live = matches.some((entry) => matchUnderway(entry, now))
  const { data } = useQuery({ ...forecastsQuery(view.id), refetchInterval: live && IN_PLAY_READ_MS })
  if (!data?.titles.length) return null
  const { teams, rest, decided } = titleRace(data.titles)
  return (
    <Section
      id="title-chances"
      title={text("Cơ hội vô địch", "Title chances")}
      note={text("máy dự đoán", "forecast")}
      help={text(
        "Máy đấu thử phần còn lại của nhánh đấu hàng nghìn lần, theo sức mạnh hiện tại của từng đội, rồi đếm mỗi đội vô địch bao nhiêu lần. Số đổi sau mỗi ván. Chỉ để tham khảo, không dùng để cá cược.",
        "The rest of the bracket is played out thousands of times with the strength each team has now, counting how often each wins. The numbers change after every game. For interest only, not for betting.",
      )}
    >
      <table className="tn-title-chances" aria-labelledby="title-chances">
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">{text("Đội", "Team")}</span>
            </th>
            {!decided && (
              <th scope="col" data-col="final">
                {text("Chung kết", "Final")}
              </th>
            )}
            <th scope="col" data-col="title">
              {text("Vô địch", "Title")}
            </th>
          </tr>
        </thead>
        <tbody>
          {teams.map((team) => (
            <Team key={team.teamId} view={view} team={team} decided={decided} />
          ))}
        </tbody>
        {rest && (
          <tfoot>
            <tr>
              <th scope="row" colSpan={2}>
                {text(`${rest.count} đội còn lại`, `${rest.count} other teams`)}
              </th>
              <td data-col="title">{toldPoints(rest.titlePoints)}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </Section>
  )
}
