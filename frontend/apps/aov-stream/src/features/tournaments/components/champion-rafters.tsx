import type { CSSProperties } from "react"
import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { CompetitionClock, StatusBadge } from "../../../components/competition-card"
import { hueOf } from "../../../components/community-ui"
import { RegionMark } from "../../../components/region-mark"
import { StreamCircuitMark } from "../../../components/stream-circuit-mark"
import { StoredPicture } from "../../../components/stored-picture"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { ThemedLogo } from "../../../components/themed-logo"
import { competitionChampion, type ChampionTeam } from "../../../lib/champion-model"
import { competitionStatus } from "../../../lib/competition-model"
import type { ChampionBanner } from "../../../lib/season-map"
import { seasonName } from "../../../lib/season-name"
import { Crest } from "../../../components/crest"
import { StreamIcon } from "../../../components/stream-icon"
import { TeamName } from "../../../components/team-name"
import { Tip } from "../../../components/stream-tip"
import "./champion-rafters.css"

/** Titles drawn as stars; more than these are a number beside one star. */
const STARS = 5

/**
 * The circuits, as the banners an arena hangs from its roof: the team that holds each on a crest, a star for each
 * title it has won there, the final it won and the season on now or next. A circuit with no holder yet hangs a blank
 * crest over the season it plays. They are the few main circuits; every season of every circuit is a page of its own
 * (`all`), which the head and, on a phone, the end of the row open. The roof is dark in both themes.
 */
export function ChampionRafters({ banners, all }: { banners: ChampionBanner[]; all: string }) {
  const { text } = useStreamLocale()
  if (!banners.length) return null
  return (
    <section className="tn-rafters" aria-labelledby="champions-now">
      <span className="tn-rafters-truss" aria-hidden="true" />
      <div className="tn-rafters-head">
        <h2 id="champions-now">{text("Hệ thống giải", "Circuits")}</h2>
        <Link to={all}>
          {text("Xem tất cả", "See all")}
          <StreamIcon name="chevronRight" size={14} />
        </Link>
      </div>
      <ol className="tn-banners">
        {banners.map((banner, at) => (
          <Banner key={banner.key} banner={banner} at={at} />
        ))}
        <li className="tn-banner-all">
          <Link to={all}>
            <StreamIcon name="calendar" size={22} />
            {text("Tất cả mùa giải", "Every season")}
            <StreamIcon name="chevronRight" size={16} />
          </Link>
        </li>
      </ol>
    </section>
  )
}

/** The crest of a circuit with no holder yet: a blank shield. */
const OPEN = { name: "?", shortName: "?" }

function Banner({ banner: { view, titles, next }, at }: { banner: ChampionBanner; at: number }) {
  const { text } = useStreamLocale()
  const { circuit, plan, tournament } = view.content
  const won = competitionChampion(view)
  const name = circuit?.name || plan.circuit || tournament.name
  const mark = circuitMarkOf(circuit?.code)
  const winner = won?.winner
  return (
    <li
      className="tn-banner"
      data-open={!winner || undefined}
      style={{ "--banner-hue": hueOf(winner?.name ?? name), "--banner-at": at } as CSSProperties}
    >
      {winner ? (
        <Cloth team={winner} />
      ) : (
        <span className="tn-banner-cloth" aria-hidden="true">
          <span />
        </span>
      )}
      <p className="tn-banner-circuit">
        <span className="tn-banner-mark" aria-hidden="true">
          {mark ? (
            <StreamCircuitMark mark={mark} />
          ) : (
            <ThemedLogo src={tournament.logoUrl} darkSrc={tournament.logoDarkUrl} />
          )}
        </span>
        {circuit?.published ? (
          <Tip label={name} cut>
            <Link to={`/pages/${circuit.code}`}>{circuit.shortName || name}</Link>
          </Tip>
        ) : (
          <Tip label={name} cut>
            <span>{circuit?.shortName || name}</span>
          </Tip>
        )}
        <RegionMark code={tournament.region} size={16} />
      </p>
      <Crest team={winner ?? OPEN} />
      {winner && <Titles count={titles} />}
      <h3>
        <Link to={`/competitions/${view.id}`}>
          {winner ? <TeamName team={winner} /> : text("Chưa có nhà vô địch", "No champion yet")}
        </Link>
      </h3>
      <p className="tn-banner-season">{seasonName(tournament.name, name)}</p>
      {won?.runnerUp && (
        <p className="tn-banner-final">
          {won.score ? <b>{won.score}</b> : text("Á quân", "Runner-up")}
          <StreamImage src={won.runnerUp.logoUrl} darkSrc={won.runnerUp.logoDarkUrl} logo name={won.runnerUp.name} />
          <Tip label={won.runnerUp.name} cut>
            <span>{won.runnerUp.shortName || won.runnerUp.name}</span>
          </Tip>
        </p>
      )}
      {next && <NextSeason view={next} circuit={name} />}
    </li>
  )
}

/** The cloth of a banner, dyed by the colours of the team's logo, or by a hue of its name when it has none. */
function Cloth({ team }: { team: ChampionTeam }) {
  const url = team.logoDarkUrl || team.logoUrl
  return (
    <span className="tn-banner-cloth" data-dyed={!!url || undefined} aria-hidden="true">
      <span>{url && <StoredPicture src={url} alt="" decoding="async" loading="lazy" />}</span>
    </span>
  )
}

function Titles({ count }: { count: number }) {
  const { text } = useStreamLocale()
  // Only published seasons are known here, so a circuit that is published in part counts less than it was won.
  const told = text(
    `${count} lần vô địch trong các mùa đã công bố`,
    `${count} ${count === 1 ? "title" : "titles"} in the published seasons`,
  )
  return (
    <Tip label={told}>
      <p className="tn-titles">
        <span className="sr-only">{told}</span>
        <span aria-hidden="true">
          {Array.from({ length: count > STARS ? 1 : count }, (_, index) => (
            <svg key={index} viewBox="0 0 12 12" width="12" height="12">
              <path d="M6 .8 7.6 4.3l3.8.4-2.8 2.5.8 3.8L6 9.1 2.6 11l.8-3.8L.6 4.7l3.8-.4Z" fill="currentColor" />
            </svg>
          ))}
          {count > STARS && <b>×{count}</b>}
        </span>
      </p>
    </Tip>
  )
}

/**
 * The season that is on or next: whether the holder is defending the title, the line of a banner that changes. One on
 * now is named; the stage at the head of the page tells how far it has come.
 */
function NextSeason({ view, circuit }: { view: CompetitionView; circuit: string }) {
  const status = competitionStatus(view.content)
  return (
    <p className="tn-banner-next">
      <Tip label={view.content.tournament.name} cut>
        <Link to={`/competitions/${view.id}`}>
          <StatusBadge status={status} size="small" />
          {status === "ONGOING" ? seasonName(view.content.tournament.name, circuit) : <CompetitionClock entry={view} />}
        </Link>
      </Tip>
    </p>
  )
}
