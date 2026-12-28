import { Link } from "react-router"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { RankBadge } from "@aov/ui/components/rank-badge"
import { TierEmblem } from "@aov/ui/components/tier-emblem"
import { StreamIcon } from "../../../../components/stream-icon"
import { StreamImage } from "../../../../components/stream-image"
import { useStreamLocale } from "../../../../components/stream-locale"
import { Tip } from "../../../../components/stream-tip"
import { ShortTeamName } from "../../../../components/team-name"
import { competitionRegionName } from "../../../../lib/competition-filters"
import { participantPath } from "../../../../lib/participant-model"
import { placeWords } from "../../../../lib/place-words"
import { shortCompetitionName } from "../../../../lib/season-name"
import { landParts, type MapTeam } from "../model/team-influence.ts"
import type { RosterPlace } from "../model/plan-book"
import { LandHelp, RankHelp, spanWords } from "./influence-help"
import { shareHundredths, sharePart } from "./team-row"
import { TeamRoster } from "./team-roster"
import "./team-card.css"

type CardProps = {
  team: MapTeam
  /** How many teams share the country. */
  of: number
  /** The year gone by the map shows, null for now. */
  until: number | null
  roster: RosterPlace | null
  sheet: boolean
  onClose: () => void
}

/** A team's part of its country and its rank there, who plays for it, and the places its land comes from. */
function CardBody({ team, of, until, roster }: Omit<CardProps, "sheet" | "onClose">) {
  const { text, languageTag, eventName } = useStreamLocale()
  const land = competitionRegionName(team.land, languageTag)
  const parts = landParts(team, shareHundredths(team.share))
  return (
    <div className="tm-card-body">
      <dl>
        <div>
          <dt>
            {text(`Lãnh thổ ở ${land}`, `Land in ${land}`)}
            <LandHelp until={until} />
          </dt>
          <dd>{sharePart(team.share)}</dd>
        </div>
        <div>
          <dt>
            {text("Hạng phong độ", "Form rank")}
            <RankHelp country={land} />
          </dt>
          <dd>
            {team.rank}
            <small>/{of}</small>
          </dd>
        </div>
      </dl>
      {roster && <TeamRoster teamId={team.id} roster={roster} />}
      <section className="tm-feats">
        <h3>
          {text(`Thành tích ${spanWords(until, text)}`, `Results of ${spanWords(until, text)}`)}
          {team.feats.length > 0 && <span>{text("Góp lãnh thổ", "Land given")}</span>}
        </h3>
        {team.feats.length ? (
          <ul>
            {team.feats.map(({ feat }, at) => {
              const { tournament } = feat.view.content
              // Short on a wide screen too, as over the lineup: the card is narrow, and the rest is in the tip.
              const [name, short] = [eventName(tournament.name), eventName(shortCompetitionName(feat.view))]
              return (
                <li key={feat.view.id}>
                  <Link to={`/competitions/${feat.view.id}`}>
                    <RankBadge place={feat.place.replace("-", "–")} size={26} />
                    <span>
                      <Tip label={name} disabled={name === short}>
                        <b>{short}</b>
                      </Tip>
                      <small>{placeWords(feat.place, text)}</small>
                    </span>
                    <TierEmblem
                      tier={tournament.tier}
                      size={20}
                      label={text(`Giải bậc ${tournament.tier}`, `Tier ${tournament.tier} tournament`)}
                      tip={false}
                    />
                    <em>{parts[at] ? `${parts[at]}%` : "<1%"}</em>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <p>{text("Chưa có hạng 1 đến 4", "No place from 1 to 4")}</p>
        )}
        {team.oldTitles > 0 && (
          <p>
            {text(
              `${team.oldTitles} lần vô địch cũ hơn không còn được tính`,
              `${team.oldTitles} older ${team.oldTitles === 1 ? "title no longer counts" : "titles no longer count"}`,
            )}
          </p>
        )}
      </section>
      <Link className="cp-button tm-card-more" to={participantPath({ kind: "TEAM", id: team.id })}>
        {text("Trang đội", "Team page")}
      </Link>
    </div>
  )
}

/** A team opened on the map: a card over its corner on a wide page, a sheet on a phone. Its name is the title bar. */
export function TeamCard({ sheet, onClose, ...body }: CardProps) {
  const { team } = body
  const { text } = useStreamLocale()
  if (sheet)
    return (
      <PublicDrawer open onOpenChange={(open) => !open && onClose()}>
        <PublicDrawerContent title={team.short} className="tm-sheet">
          <CardBody {...body} />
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
          <ShortTeamName name={team.name} short={team.short} />
        </h2>
        <button type="button" aria-label={text("Đóng", "Close")} onClick={onClose}>
          <StreamIcon name="close" size={18} />
        </button>
      </header>
      <CardBody {...body} />
    </section>
  )
}
