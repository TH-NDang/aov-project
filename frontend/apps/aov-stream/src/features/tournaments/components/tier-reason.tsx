import { useId, type CSSProperties } from "react"
import { TierEmblem } from "@aov/ui/components/tier-emblem"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import type { CompetitionView, TierScore } from "@aov/community-contracts"
import {
  cancelledReading,
  criterionName,
  criterionReading,
  TIER_FLOORS,
  type TierPart,
} from "@aov/community-contracts/tier-points"
import { formatDay } from "../../../components/community-ui"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { codeName, TIER_NAMES } from "../../../lib/competition-model"
import "./tier-reason.css"

/** Where the points stand between nothing and 100, over the stretch of each tier. */
function TierScale({ score }: { score: TierScore }) {
  return (
    <div className="tn-tier-scale" aria-hidden="true" style={{ "--points": score.points } as CSSProperties}>
      {TIER_FLOORS.map(([tier, least], at) => (
        <span
          key={tier}
          data-on={tier === score.tier || undefined}
          style={{ flexGrow: (TIER_FLOORS[at - 1]?.[1] ?? 100) - least }}
        >
          {tier}
        </span>
      ))}
    </div>
  )
}

function Criterion({ part, score }: { part: TierPart; score: TierScore }) {
  const { text, languageTag } = useStreamLocale()
  const { criterion, points, most } = part
  return (
    <li>
      <b>{criterionName(criterion, text)}</b>
      <span className="tn-tier-points">
        {points == null ? (
          text("Chưa tính", "Not counted")
        ) : (
          <>
            <strong>{points.toLocaleString(languageTag)}</strong>/{most}
          </>
        )}
      </span>
      <small>{criterionReading(criterion, score.facts, text, languageTag)}</small>
      <i aria-hidden="true" style={{ "--share": (points ?? 0) / most } as CSSProperties} />
    </li>
  )
}

/**
 * The tier of a competition in its head, and what it comes from: a press opens the points of the event with what each was
 * read from. One that has not begun has no points yet, so its tier is only the one expected of it.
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
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="tn-tier-ask" aria-label={asked}>
          {mark}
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
              <strong>{score.points.toLocaleString(languageTag)}</strong> {text("trên 100 điểm", "of 100 points")}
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
        <TierScale score={score} />
        <ul>
          {score.parts.map((part) => (
            <Criterion key={part.criterion} part={part} score={score} />
          ))}
        </ul>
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
