import { Link } from "react-router"
import { personRoleLabels, type CompetitionParticipant } from "@aov/community-contracts"
import { DivisionMark } from "./division-mark"
import { personRoleEnglish, regionName } from "./community-ui"
import { PlayerMark } from "./player-mark"
import { RegionMark } from "./region-mark"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import { StreamIcon } from "./stream-icon"
import { TeamName } from "./team-name"
import { participantPath } from "../lib/participant-model"
import "./participant-card.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { Tip } from "./stream-tip"

/**
 * One team or player: its mark, its name, and where it plays. A team goes by `short` on a phone, the name its list
 * tells it apart by.
 */
export function ParticipantCard({ item, short }: { item: CompetitionParticipant; short?: string }) {
  const { text, languageTag } = useStreamLocale()
  const region = regionName(item.country, languageTag)
  const count = text(
    `${item.competitions} giải`,
    `${item.competitions} ${item.competitions === 1 ? "tournament" : "tournaments"}`,
  )
  return (
    <li className="pt-card">
      {item.kind === "TEAM" ? (
        <StreamImage src={item.imageUrl} darkSrc={item.imageDarkUrl} logo name={item.shortName || item.name} />
      ) : (
        <PlayerMark name={item.name} size={44} round={item.kind === "PERSON"} />
      )}
      <span className="pt-card-text">
        <Tip label={item.name} cut>
          <Link to={participantPath(item)}>
            {item.kind === "TEAM" ? (
              <TeamName team={{ name: item.name, shortName: short || item.shortName }} />
            ) : (
              item.name
            )}
          </Link>
        </Tip>
        <small>
          {region && <RegionMark code={item.country} size={16} />}
          <DivisionMark division={item.division} />
          {item.kind === "PERSON" ? (
            item.roles.length > 0 || item.team ? (
              <MetaFacts
                facts={[
                  item.roles.length > 0 && {
                    key: "roles",
                    value: item.roles.map((role) => text(personRoleLabels[role], personRoleEnglish[role])).join(", "),
                  },
                  item.team && {
                    key: "team",
                    icon: <StreamIcon name="shield" size={13} />,
                    value: <TeamName team={item.team} bare />,
                  },
                ]}
              />
            ) : (
              count
            )
          ) : item.kind === "PLAYER" && item.team ? (
            <TeamName team={item.team} bare />
          ) : (
            count
          )}
        </small>
      </span>
    </li>
  )
}
