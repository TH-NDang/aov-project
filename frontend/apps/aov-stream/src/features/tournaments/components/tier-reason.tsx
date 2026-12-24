import { useId } from "react"
import { InfoPip } from "@aov/ui/components/info-pip"
import { TierEmblem } from "@aov/ui/components/tier-emblem"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import type { CompetitionView } from "@aov/community-contracts"
import { cancelledReading, TIER_FLOORS, type TierCriterion } from "@aov/community-contracts/tier-points"
import { formatDay } from "../../../components/community-ui"
import { StreamIcon, type StreamIconName } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { codeName, TIER_NAMES } from "../../../lib/competition-model"
import { tierReasons, type TierReason } from "../../../lib/tier-reasons"
import "./tier-reason.css"

const ICONS: Record<TierCriterion, StreamIconName> = {
  ROLE: "globe",
  FIELD: "users",
  PRIZE: "coins",
  DRAFT: "ban",
  VIDEO: "play",
  YEAR: "calendar",
}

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

/**
 * The tier of a competition in its head, and what it comes from: a press opens what gave the event its points and
 * what it lost them to. One that has not begun has no points yet, so its tier is only the one expected of it.
 */
export function TierReason({ view }: { view: CompetitionView }) {
  const { text, languageTag } = useStreamLocale()
  const phone = usePageLayout() === "compact"
  const title = useId()
  const { tournament } = view.content
  const name = codeName(TIER_NAMES, tournament.tier, text)
  if (!name) return null
  const mark = (
    <>
      <TierEmblem tier={tournament.tier} size={20} label={name} />
      <span aria-hidden="true">{name}</span>
    </>
  )
  const { tierPin: pin } = tournament
  const { score, previousTier, changedAt } = view.tierAssessment ?? {}
  if (!score)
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
  const asked = text(`Vì sao hạng ${tournament.tier}?`, `Why ${name}?`)
  const before = codeName(TIER_NAMES, previousTier, text)
  const cancelled = cancelledReading(score.facts, text)
  const { gains, losses } = tierReasons(score, text, languageTag)
  const next = TIER_FLOORS[TIER_FLOORS.findIndex(([tier]) => tier === score.tier) - 1]
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="tn-tier-ask" aria-label={asked}>
          {mark}
          <InfoPip className="tn-tier-pip" size={13} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        drawerTitle={asked}
        align="start"
        sideOffset={8}
        collisionPadding={12}
        className="hub-popover tn-tier-card"
        aria-labelledby={phone ? undefined : title}
      >
        <header>
          <TierEmblem tier={tournament.tier} size={40} label={name} />
          <div>
            {!phone && <h4 id={title}>{asked}</h4>}
            <p>
              <strong>{score.points.toLocaleString(languageTag)}</strong> {text("điểm", "points")}
              {next && text(`, hạng ${next[0]} từ ${next[1]} điểm`, `, ${next[0]}-Tier from ${next[1]}`)}
            </p>
          </div>
        </header>
        {pin && (
          <p className="tn-tier-note">
            {text(
              `Ban biên tập đặt hạng này: ${pin.reason}. Theo điểm là hạng ${score.tier}.`,
              `Set by the editors: ${pin.reason}. Its points give ${score.tier}-Tier.`,
            )}
          </p>
        )}
        {cancelled && <p className="tn-tier-note">{cancelled}</p>}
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
      </PopoverContent>
    </Popover>
  )
}
