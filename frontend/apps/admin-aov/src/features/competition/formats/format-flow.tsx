import { Fragment } from "react"
import type { FormatStage } from "@aov/community-contracts"
import { ArrowRight } from "lucide-react"
import { cn } from "@aov/ui/lib/utils"
import { formatStageLabel } from "../model/format-templates"
import { TIE_BREAK_PRESETS } from "../workspace/plan-fields"
import { DRAFT_RULE_NAMES } from "../workspace/stage-rules"
import { Chip } from "../workspace/parts"
import { MetaFacts } from "@aov/ui/components/meta-facts"

/** A format's stages in one line, as short as a card can hold: each stage's format and series length. */
export function FormatSequence({ stages, className }: { stages: FormatStage[]; className?: string }) {
  return (
    <span className={cn("type-meta flex flex-wrap items-center gap-x-1.5 gap-y-1", className)}>
      {stages.map((stage, index) => (
        <Fragment key={stage.code}>
          {index > 0 && <ArrowRight className="size-3 shrink-0" aria-label="rồi" />}
          <span>{formatStageLabel(stage)}</span>
        </Fragment>
      ))}
    </span>
  )
}

/** The stages of a format one under another, each with the rules it is played, scored and left by. */
export function FormatFlow({ stages }: { stages: FormatStage[] }) {
  return (
    <ol className="grid gap-2">
      {stages.map((stage, index) => {
        const league = stage.format === "ROUND_ROBIN"
        const facts = [
          ...(league ? [`Thắng ${stage.winPoints}, thua ${stage.lossPoints}`] : []),
          ...(league && stage.tieBreakers.length
            ? [
                `Bằng điểm: ${(TIE_BREAK_PRESETS[stage.tieBreakers.join(",")] ?? stage.tieBreakers.join(" → ")).toLowerCase()}`,
              ]
            : []),
          ...(stage.draftRule ? [DRAFT_RULE_NAMES[stage.draftRule]] : []),
          ...(stage.rulesNote ? ["Có luật khác"] : []),
        ]
        return (
          <li
            key={stage.code}
            className="grid gap-x-4 gap-y-2 rounded-lg border bg-card p-3 sm:grid-cols-[7.5rem_minmax(0,1fr)]"
          >
            <div className="flex items-baseline gap-2 sm:grid sm:content-start sm:gap-0.5">
              <span className="type-meta">Giai đoạn {index + 1}</span>
              <span className="type-label">{stage.name}</span>
            </div>
            <div className="grid min-w-0 gap-2">
              <span className="flex flex-wrap gap-1.5">
                <Chip>{formatStageLabel(stage)}</Chip>
                {(league ? stage.advance > 0 : stage.advance > 1) && <Chip tone="ok">{stage.advance} đội đi tiếp</Chip>}
              </span>
              {facts.length > 0 && (
                <span className="type-meta">
                  <MetaFacts facts={facts.map((value) => ({ key: value, value }))} />
                </span>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
