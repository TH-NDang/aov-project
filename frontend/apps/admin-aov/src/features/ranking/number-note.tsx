import { Button } from "@aov/ui/components/button"
import { Kbd } from "@aov/ui/components/kbd"
import { Evidence, pictureOf } from "./evidence"
import type { RankingDetail, RankingHero, RankingMetric } from "./ranking-api"
import { METRICS, editText } from "./ranking-model"
import { problemOf, type TypedValues } from "./typed-values"
import "./number-note.css"

export interface NumberAt {
  heroId: string
  metric: RankingMetric
}

/**
 * What there is to know of one number: the picture it was read from, why it is in doubt, or what is wrong with the text
 * typed over it. Null where there is nothing to say.
 */
export function numberNote(detail: RankingDetail, at: NumberAt | null, typed: TypedValues) {
  const hero = detail.heroes.find((entry) => entry.heroId === at?.heroId)
  const value = hero?.values.find((entry) => entry.metric === at?.metric)
  if (!hero || !value) return null
  const text = typed.get(hero.heroId)?.[value.metric]
  const image = pictureOf(detail, value)
  const problem = problemOf(value.metric, text)
  const inDoubt = value.needsReview && value.number != null && text === undefined
  return image || problem || value.note || inDoubt ? { hero, value, image, problem, inDoubt } : null
}

/** That on one line, for the foot of the table. */
export function NumberNote({
  hero,
  value,
  image,
  problem,
  inDoubt,
  canWrite,
  onType,
}: NonNullable<ReturnType<typeof numberNote>> & {
  canWrite: boolean
  onType: (hero: RankingHero, metric: RankingMetric, text: string) => void
}) {
  const subject = `${hero.nameOnScreen}, ${METRICS[value.metric].label.toLowerCase()}`
  return (
    <section className="rkn" aria-label={subject}>
      <p className="type-label truncate">{subject}</p>
      {image && value.source && <Evidence key={image.imageId} image={image} source={value.source} subject={subject} />}
      {(problem ?? value.note) && (
        <p className="rkn-why type-meta" data-problem={!!problem || undefined}>
          {problem ?? value.note}
        </p>
      )}
      {inDoubt && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!canWrite}
          onClick={() => onType(hero, value.metric, editText(value.number))}
        >
          Số này đúng <Kbd className="usf-key">Enter</Kbd>
        </Button>
      )}
    </section>
  )
}
