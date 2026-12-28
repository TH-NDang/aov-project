import { Link } from "react-router"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { RankBadge } from "@aov/ui/components/rank-badge"
import { TierEmblem } from "@aov/ui/components/tier-emblem"
import { CompetitionName } from "../../../../components/competition-name"
import { StreamIcon } from "../../../../components/stream-icon"
import { StreamImage } from "../../../../components/stream-image"
import { useStreamLocale } from "../../../../components/stream-locale"
import { TeamName } from "../../../../components/team-name"
import { competitionRegionName } from "../../../../lib/competition-filters"
import { participantPath } from "../../../../lib/participant-model"
import { placeWords } from "../../../../lib/place-words"
import type { MapTeam } from "../model/team-influence.ts"
import type { RosterPlace } from "../model/plan-book"
import { LandHelp, RankHelp } from "./influence-help"
import { sharePart } from "./team-row"
import { TeamRoster } from "./team-roster"
import "./team-card.css"

/** A team's part of its country and its rank there, who plays for it, and the places its land comes from. */
function CardBody({ team, among, roster }: { team: MapTeam; among: readonly MapTeam[]; roster: RosterPlace | null }) {
  const { text, languageTag } = useStreamLocale()
  const land = competitionRegionName(team.land, languageTag)
  const held = among.reduce((sum, { share }) => sum + share, 0)
  return (
    <div className="tm-card-body">
      <dl>
        <div>
          <dt>
            {text(`Lãnh thổ ở ${land}`, `Land in ${land}`)}
            <LandHelp country={land} unclaimed={held < 0.995} />
          </dt>
          <dd>{sharePart(team.share)}</dd>
        </div>
        <div>
          <dt>
            {text("Hạng ảnh hưởng", "Influence rank")}
            <RankHelp country={land} />
          </dt>
          <dd>
            {team.rank}
            <small>/{among.length}</small>
          </dd>
        </div>
      </dl>
      {roster && <TeamRoster teamId={team.id} roster={roster} />}
      {team.feats.length ? (
        <ul aria-label={text("Thành tích được tính", "Results that count")}>
          {team.feats.map(({ feat }) => {
            const { tournament } = feat.view.content
            return (
              <li key={feat.view.id}>
                <Link to={`/competitions/${feat.view.id}`}>
                  <RankBadge place={feat.place.replace("-", "–")} size={26} />
                  <span>
                    <b>
                      <CompetitionName view={feat.view} bare />
                    </b>
                    <small>{placeWords(feat.place, text)}</small>
                  </span>
                  <TierEmblem
                    tier={tournament.tier}
                    size={20}
                    label={text(`Giải bậc ${tournament.tier}`, `Tier ${tournament.tier} tournament`)}
                    tip={false}
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <p>{text("Chưa có hạng 1 đến 4 trong ba năm qua", "No place from 1 to 4 in the last three years")}</p>
      )}
      <Link className="cp-button tm-card-more" to={participantPath({ kind: "TEAM", id: team.id })}>
        {text("Trang đội", "Team page")}
      </Link>
    </div>
  )
}

/** A team opened on the map: a card over its corner on a wide page, a sheet on a phone. Its name is the title bar. */
export function TeamCard({
  team,
  among,
  roster,
  sheet,
  onClose,
}: {
  team: MapTeam
  /** The teams that share the country, this one with them. */
  among: readonly MapTeam[]
  roster: RosterPlace | null
  sheet: boolean
  onClose: () => void
}) {
  const { text } = useStreamLocale()
  if (sheet)
    return (
      <PublicDrawer open onOpenChange={(open) => !open && onClose()}>
        <PublicDrawerContent title={team.name} className="tm-sheet">
          <CardBody team={team} among={among} roster={roster} />
        </PublicDrawerContent>
      </PublicDrawer>
    )
  return (
    <section
      className="tm-card"
      aria-label={team.name}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose()
      }}
    >
      <header>
        <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />
        <h2>
          <TeamName team={team} whole />
        </h2>
        <button type="button" aria-label={text("Đóng", "Close")} onClick={onClose}>
          <StreamIcon name="close" size={18} />
        </button>
      </header>
      <CardBody team={team} among={among} roster={roster} />
    </section>
  )
}
