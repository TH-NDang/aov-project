import { useState } from "react"
import { Input } from "@aov/ui/components/input"
import type { RankingHero, RankingMetric } from "./ranking-api"
import { METRICS, editText, formatValue } from "./ranking-model"
import { problemOf } from "./typed-values"

/**
 * One number of a hero as a box to type over. It reads as text until it is pointed at, unless the number is missing or
 * in doubt. While it is being typed in, it keeps the text as typed.
 */
export function NumberBox({
  hero,
  metric,
  typed,
  disabled,
  onType,
}: {
  hero: RankingHero
  metric: RankingMetric
  typed: string | undefined
  disabled: boolean
  onType: (hero: RankingHero, metric: RankingMetric, text: string) => void
}) {
  const [text, setText] = useState<string | null>(null)
  const value = hero.values.find((entry) => entry.metric === metric)
  if (!value) return <span className="type-body text-muted-foreground">—</span>
  return (
    <Input
      data-cell={metric}
      data-hero={hero.heroId}
      data-quiet={(!value.needsReview && typed === undefined) || undefined}
      data-open={(value.needsReview && typed === undefined) || undefined}
      inputMode="decimal"
      autoComplete="off"
      aria-label={`${hero.nameOnScreen}, ${METRICS[metric].label}`}
      aria-invalid={!!problemOf(metric, typed) || undefined}
      placeholder="—"
      disabled={disabled}
      value={text ?? typed ?? (value.number == null ? "" : formatValue(metric, value.number))}
      onFocus={(event) => {
        setText(typed ?? editText(value.number))
        const box = event.currentTarget
        requestAnimationFrame(() => document.activeElement === box && box.select())
      }}
      onBlur={() => setText(null)}
      onKeyDown={(event) => {
        // Enter over a number in doubt says it is right; the sheet then goes to the next box.
        if (event.key === "Enter" && value.needsReview && value.number != null && typed === undefined)
          onType(hero, metric, editText(value.number))
      }}
      onChange={(event) => {
        setText(event.target.value)
        onType(hero, metric, event.target.value)
      }}
    />
  )
}
