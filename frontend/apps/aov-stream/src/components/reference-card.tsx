import { useState, type ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { personRoleLabels, type ReferenceKind, type ReferencePreview } from "@aov/community-contracts"
import { entityKindIcons } from "@aov/ui/components/entity-kind-icons"
import {
  entityKindLabel,
  referenceTranslation,
  safeEntityIconUrl,
  type EntityReference,
} from "@aov/ui/lib/entity-rich-text"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { playerName } from "@aov/ui/lib/player-name"
import { previewKind } from "@aov/ui/lib/running-text-names"
import { nameTag } from "../lib/name-tag"
import { codeName, TIER_NAMES } from "../lib/competition-model"
import { referenceNamesQuery, referencePreviewQuery } from "../lib/reference-api"
import { circuitPathOf, firstLine, pageCodeOfPath } from "../lib/reference-model"
import { dayRange, personRoleEnglish, regionName } from "./community-ui"
import { PlayerMark } from "./player-mark"
import { RegionMark } from "./region-mark"
import { StreamIcon } from "./stream-icon"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import { TaggedName } from "./two-length-name"
import "./reference-card.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"

type CardProps = {
  entity: EntityReference
  label: string
  to: string
  /** Leaves out the arrow at its end, where words under the card say that its page opens. */
  plain?: boolean
}

/** What a name in a text opens, at a glance: its mark, what kind of thing it is, its name and one line about it. */
export function ReferenceCard(props: CardProps) {
  const kind = previewKind(props.entity.kind)
  return kind ? <RecordCard {...props} kind={kind} /> : <GameCard {...props} />
}

/** A record of the community; its name shows at once, its logo and its line when they are read. */
function RecordCard({ entity, label, to, plain, kind }: CardProps & { kind: ReferenceKind }) {
  const { languageTag } = useStreamLocale()
  const { data, isPending } = useQuery(referencePreviewQuery(kind, entity.id))
  const written = data?.name ?? referenceTranslation(entity, languageTag)?.name ?? label
  const name = kind === "PLAYER" ? playerName(written) : written
  const person = kind === "PLAYER" || kind === "PERSON"
  // A competition shows the mark of its circuit, found through the list of names, which texts have read already.
  const names = useQuery({ ...referenceNamesQuery, enabled: kind === "COMPETITION" })
  const circuitPath = kind === "CIRCUIT" ? (data?.path ?? to) : circuitPathOf(names.data?.items, entity.id)
  const mark = kind === "CIRCUIT" || kind === "COMPETITION" ? circuitMarkOf(pageCodeOfPath(circuitPath)) : undefined
  return (
    <CardFrame
      entity={entity}
      to={to}
      name={name}
      shortName={data?.shortName}
      plain={plain}
      mark={
        person ? (
          <PlayerMark name={name} size={48} round={kind === "PERSON"} />
        ) : (
          <StreamImage
            src={data?.logoUrl}
            darkSrc={data?.logoDarkUrl}
            logo
            mark={mark}
            name={data?.shortName || name}
          />
        )
      }
    >
      {data ? <RecordLine preview={data} /> : isPending ? <i className="hub-ref-wait" aria-hidden="true" /> : null}
    </CardFrame>
  )
}

function RecordLine({ preview }: { preview: ReferencePreview }) {
  const { text, languageTag } = useStreamLocale()
  const { kind, country, summary, competitions, event, latest } = preview
  const region = regionName(country, languageTag)
  const count = text(`${competitions} giải`, `${competitions} ${competitions === 1 ? "tournament" : "tournaments"}`)
  if (kind === "CIRCUIT" || kind === "ORGANIZATION")
    return (
      <>
        {summary ||
          (kind === "CIRCUIT" && competitions > 0
            ? text(`${competitions} mùa giải`, `${competitions} ${competitions === 1 ? "season" : "seasons"}`)
            : region)}
      </>
    )
  // Each fact after its small picture; the region's is its flag.
  const where = region && { key: "region", icon: <RegionMark code={country} size={14} />, value: region }
  const competition = latest?.competition && {
    key: "competition",
    icon: <StreamIcon name="trophy" size={13} />,
    value: latest.competition,
  }
  const team = latest?.team?.name && {
    key: "team",
    icon: <StreamIcon name="shield" size={13} />,
    value: latest.team.name,
  }
  const facts =
    kind === "COMPETITION"
      ? [
          (event?.startsOn || event?.endsOn) && {
            key: "days",
            icon: <StreamIcon name="calendar" size={13} />,
            value: dayRange(event.startsOn, event.endsOn),
          },
          codeName(TIER_NAMES, event?.tier, text) && {
            key: "tier",
            icon: <StreamIcon name="star" size={13} />,
            value: codeName(TIER_NAMES, event?.tier, text),
          },
          where,
        ]
      : kind === "TEAM"
        ? [
            where,
            competitions > 0 && { key: "count", icon: <StreamIcon name="list" size={13} />, value: count },
            competition,
          ]
        : kind === "PLAYER"
          ? [team || where, competition]
          : [
              latest?.roles.length && {
                key: "roles",
                icon: <StreamIcon name="user" size={13} />,
                value: latest.roles.map((role) => text(personRoleLabels[role], personRoleEnglish[role])).join(", "),
              },
              team,
              competition,
            ]
  return <MetaFacts facts={facts} />
}

/** An entry of the game, which opens on the Wiki. */
function GameCard({ entity, label, to }: CardProps) {
  const { text, languageTag } = useStreamLocale()
  const [failed, setFailed] = useState(false)
  const translation = referenceTranslation(entity, languageTag)
  const icon = safeEntityIconUrl(entity.icon)
  const Fallback = entityKindIcons[entity.kind]
  return (
    <CardFrame
      entity={entity}
      to={to}
      name={translation?.name ?? label}
      mark={
        icon && !failed ? (
          <img className="hub-ref-art" src={icon} alt="" onError={() => setFailed(true)} />
        ) : (
          <span className="hub-ref-art">
            <Fallback size={26} />
          </span>
        )
      }
    >
      {firstLine(translation?.description ?? "") ?? text("Mở trên AOV WiKi", "Opens on AOV WiKi")}
    </CardFrame>
  )
}

/** The whole card is one link, with the arrow at its end that says a page opens. */
function CardFrame({
  entity,
  to,
  name,
  shortName,
  plain,
  mark,
  children,
}: {
  entity: EntityReference
  to: string
  name: string
  shortName?: string
  plain?: boolean
  mark: ReactNode
  children: ReactNode
}) {
  const { languageTag } = useStreamLocale()
  const external = !to.startsWith("/")
  const content = (
    <>
      <span className="hub-ref-mark">{mark}</span>
      <span className="hub-ref-words">
        <span className="hub-ref-kind">{entityKindLabel(entity.kind, languageTag)}</span>
        <b>
          <TaggedName name={name} tag={nameTag(name, shortName)} />
        </b>
        <span className="hub-ref-line">{children}</span>
      </span>
      {!plain && <StreamIcon name={external ? "external" : "chevronRight"} size={16} />}
    </>
  )
  return external ? (
    <a className="hub-ref-card" href={to}>
      {content}
    </a>
  ) : (
    <Link className="hub-ref-card" to={to}>
      {content}
    </Link>
  )
}
