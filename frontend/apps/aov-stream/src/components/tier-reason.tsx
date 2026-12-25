import { useId, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { InfoPip } from "@aov/ui/components/info-pip"
import { TierEmblem } from "@aov/ui/components/tier-emblem"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import type { CompetitionView } from "@aov/community-contracts"
import type { TitleText } from "@aov/community-contracts/match-titles"
import { cancelledReading, TIER_FLOORS, type TierCriterion } from "@aov/community-contracts/tier-points"
import { formatDay } from "./community-ui"
import { StreamIcon, type StreamIconName } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import { codeName, TIER_NAMES } from "../lib/competition-model"
import { tierReasons, type TierReason } from "../lib/tier-reasons"
import { competitionQuery } from "../lib/tournament-api"
import { useRestOpen } from "../lib/use-rest-open"
import { CardArrow } from "./card-arrow"
import "./tier-reason.css"

const ICONS: Record<TierCriterion, StreamIconName> = {
  ROLE: "globe",
  FIELD: "users",
  PRIZE: "coins",
  DRAFT: "ban",
  VIDEO: "play",
  YEAR: "calendar",
}

const whyTier = ({ content }: CompetitionView, text: TitleText) =>
  text(`Vì sao hạng ${content.tournament.tier}?`, `Why ${content.tournament.tier}-Tier?`)

/** One side of the tier: what the event has its points from, or what it lost them to. */
function Reasons({ title, reasons, gain }: { title: string; reasons: TierReason[]; gain?: boolean }) {
  if (!reasons.length) return null
  return (
    <section data-gain={gain || undefined}>
      <h5>{title}</h5>
      <ul>
        {reasons.map(({ criterion, line, note }) => (
          <li key={criterion}>
            <StreamIcon name={ICONS[criterion]} size={16} />
            <span>
              {line}
              {note && <small>{note}</small>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** What gave an event its points and what it lost them to; one that has not begun has only the tier expected of it. */
function TierWhy({ view, titleId }: { view: CompetitionView; titleId?: string }) {
  const { text, languageTag } = useStreamLocale()
  const { tournament } = view.content
  const { tierPin: pin } = tournament
  const { score, previousTier, changedAt } = view.tierAssessment ?? {}
  const name = codeName(TIER_NAMES, tournament.tier, text) ?? ""
  const before = codeName(TIER_NAMES, previousTier, text)
  const cancelled = score && cancelledReading(score.facts, text)
  const { gains, losses } = score ? tierReasons(score, text, languageTag) : { gains: [], losses: [] }
  const next = score && TIER_FLOORS[TIER_FLOORS.findIndex(([tier]) => tier === score.tier) - 1]
  return (
    <div className="tn-tier-body">
      <header>
        <TierEmblem tier={tournament.tier} size={40} label={name} tip={false} />
        <div>
          {titleId && <h4 id={titleId}>{score ? whyTier(view, text) : name}</h4>}
          {score ? (
            <p>
              <strong>{score.points.toLocaleString(languageTag)}</strong> {text("điểm", "points")}
              {next && text(`, hạng ${next[0]} từ ${next[1]} điểm`, `, ${next[0]}-Tier from ${next[1]}`)}
            </p>
          ) : (
            <p>
              {pin
                ? text("Hạng do ban biên tập đặt", "Tier set by the editors")
                : text("Hạng dự kiến tới khi giải bắt đầu", "Expected tier until it begins")}
            </p>
          )}
        </div>
      </header>
      {pin && (
        <p className="tn-tier-note">
          {score
            ? text(
                `Ban biên tập đặt hạng này: ${pin.reason}. Theo điểm là hạng ${score.tier}.`,
                `Set by the editors: ${pin.reason}. Its points give ${score.tier}-Tier.`,
              )
            : pin.reason}
        </p>
      )}
      {cancelled && <p className="tn-tier-note">{cancelled}</p>}
      {score && (
        <>
          <div className="tn-tier-why">
            <Reasons title={text("Được điểm nhờ", "Points for")} reasons={gains} gain />
            <Reasons title={text("Mất điểm vì", "Points lost to")} reasons={losses} />
          </div>
          <p className="tn-tier-foot">
            {before && changedAt
              ? text(
                  `Đổi từ hạng ${previousTier} ngày ${formatDay(changedAt)}.`,
                  `Moved from ${before} on ${formatDay(changedAt)}.`,
                )
              : text("Hạng tự tính lại khi có số liệu mới.", "Worked out again whenever there is new data.")}
          </p>
        </>
      )}
    </div>
  )
}

/**
 * The tier of a competition in its head, and what it comes from: on a wide screen a mouse resting on it opens the card,
 * on a phone a press does. One that has not begun has no points yet, so its tier is only the one expected of it.
 */
export function TierReason({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  const phone = usePageLayout() === "compact"
  const rest = useRestOpen()
  const title = useId()
  const { tier, tierPin: pin } = view.content.tournament
  const name = codeName(TIER_NAMES, tier, text)
  if (!name) return null
  const mark = (
    <>
      <TierEmblem tier={tier} size={20} label={name} tip={false} />
      <span aria-hidden="true">{name}</span>
    </>
  )
  if (!view.tierAssessment)
    return (
      <Tip
        label={
          pin ? text("Hạng do ban biên tập đặt", "Tier set by the editors") : text("Hạng dự kiến", "Expected tier")
        }
        line={pin ? pin.reason : text("Tính điểm khi giải bắt đầu", "Points are counted once the event begins")}
      >
        <span>{mark}</span>
      </Tip>
    )
  const asked = whyTier(view, text)
  return (
    <Popover open={rest.open} onOpenChange={rest.onOpenChange}>
      <PopoverTrigger asChild {...rest.trigger}>
        <button type="button" className="tn-tier-ask" aria-label={asked}>
          {mark}
          <InfoPip className="tn-tier-pip" size={13} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        drawerTitle={asked}
        align="start"
        sideOffset={10}
        collisionPadding={12}
        className="hub-popover tn-tier-card"
        aria-labelledby={phone ? undefined : title}
        {...rest.content}
        onOpenAutoFocus={(event) => {
          // The card a resting mouse opened leaves the focus where it is.
          if (rest.rested) event.preventDefault()
        }}
      >
        {!phone && <CardArrow pressed />}
        <TierWhy view={view} titleId={phone ? undefined : title} />
      </PopoverContent>
    </Popover>
  )
}

/** The card of a tier in a list, once the event is read; the points come with the event alone, not with its list. */
function TierGlance({ id }: { id: string }) {
  const { data: view } = useQuery(competitionQuery(id))
  const title = useId()
  if (!view) return null
  return (
    <HoverCardContent
      // Beside the emblem, so the mouse can go on down the list from one to the next.
      side="right"
      align="start"
      alignOffset={-14}
      sideOffset={12}
      collisionPadding={12}
      className="hub-popover tn-tier-card"
      aria-labelledby={title}
      // The emblem stands in the link to its event, which a press on the card must not open.
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      <CardArrow />
      <TierWhy view={view} titleId={title} />
    </HoverCardContent>
  )
}

/**
 * The tier of an event in a list. A mouse resting on the emblem shows what the tier comes from, without opening the
 * event; its link asks for the event at that moment anyway. A tap opens the event, as anywhere else on its link.
 */
export function TierMark({ entry, size }: { entry: CompetitionView; size?: number }) {
  const { text } = useStreamLocale()
  const [asked, setAsked] = useState(false)
  const { tier } = entry.content.tournament
  const name = codeName(TIER_NAMES, tier, text)
  if (!name) return null
  return (
    <HoverCard openDelay={120} closeDelay={160} onOpenChange={(open) => open && setAsked(true)}>
      <HoverCardTrigger asChild>
        <span className="tn-tier-spot">
          <TierEmblem tier={tier} size={size} label={name} tip={false} />
        </span>
      </HoverCardTrigger>
      {asked && <TierGlance id={entry.id} />}
    </HoverCard>
  )
}
