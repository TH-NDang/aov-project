import { Check } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { ToolSheet } from "@/components/tool-sheet"
import { Evidence, pictureOf } from "./evidence"
import { NumberBox } from "./number-box"
import type { RankingDetail, RankingHero, RankingMetric } from "./ranking-api"
import { METRICS, METRIC_ORDER, editText } from "./ranking-model"
import { problemOf, type TypedCells } from "./typed-values"
import "./hero-numbers.css"

/** All numbers of one hero over a narrow list, each beside the picture it was read from. */
export function HeroNumbers({
  detail,
  hero,
  typed,
  canWrite,
  saving,
  onType,
  onSave,
  onClose,
}: {
  detail: RankingDetail
  hero: RankingHero | undefined
  typed: TypedCells | undefined
  canWrite: boolean
  saving: boolean
  onType: (hero: RankingHero, metric: RankingMetric, text: string) => void
  onSave: () => void
  onClose: () => void
}) {
  return (
    <ToolSheet title={hero?.nameOnScreen ?? ""} open={!!hero} onClose={onClose}>
      {hero && (
        <form
          className="rkh"
          onSubmit={(event) => {
            event.preventDefault()
            onSave()
            onClose()
          }}
        >
          <ul>
            {METRIC_ORDER.map((metric) => {
              const value = hero.values.find((entry) => entry.metric === metric)
              const image = value && pictureOf(detail, value)
              const problem = problemOf(metric, typed?.[metric])
              const inDoubt = value?.needsReview && value.number != null && typed?.[metric] === undefined
              return (
                <li key={metric}>
                  <span className="rkh-name type-body">
                    {METRICS[metric].label}
                    {(problem ?? value?.note) && (
                      <span className="type-meta" data-problem={!!problem || undefined}>
                        {problem ?? value?.note}
                      </span>
                    )}
                  </span>
                  {image && value.source && (
                    <Evidence
                      image={image}
                      source={value.source}
                      subject={`${hero.nameOnScreen}, ${METRICS[metric].label.toLowerCase()}`}
                      name={false}
                    />
                  )}
                  {inDoubt && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={!canWrite}
                      aria-label={`${METRICS[metric].label}: số này đúng`}
                      onClick={() => onType(hero, metric, editText(value.number))}
                    >
                      <Check aria-hidden />
                    </Button>
                  )}
                  <NumberBox
                    hero={hero}
                    metric={metric}
                    typed={typed?.[metric]}
                    disabled={!canWrite || saving}
                    onType={onType}
                  />
                </li>
              )
            })}
          </ul>
          <Button type="submit" className="rkh-save" disabled={!typed || saving}>
            Lưu
          </Button>
        </form>
      )}
    </ToolSheet>
  )
}
