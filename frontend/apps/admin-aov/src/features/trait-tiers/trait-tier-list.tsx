import { X } from "lucide-react"
import { cn } from "@aov/ui/lib/utils"
import type { PublicHero } from "@/lib/public-heroes"
import type { TraitTierHero } from "./trait-tiers-api"
import { TIERS, kitSummary, shownTier, type TierEdits } from "./trait-tiers-model"

/**
 * The heroes of one trait in the order readers see them, each with what its kit says, the tier the machine suggests
 * and five buttons to give a tier. A hero with an unsaved pick is marked until it is saved.
 */
export function TraitTierList({
  heroes,
  names,
  edits,
  canWrite,
  onPick,
}: {
  heroes: readonly TraitTierHero[]
  names: ReadonlyMap<string, PublicHero>
  edits: TierEdits
  canWrite: boolean
  onPick: (hero: TraitTierHero, tier: number | null) => void
}) {
  if (!heroes.length) return <p className="type-meta py-6 text-center">Chưa tướng nào có đặc điểm này.</p>

  return (
    <ol className="divide-y rounded-xl border bg-card">
      {heroes.map((hero) => {
        const known = names.get(hero.code)
        const tier = shownTier(hero, edits)
        const edited = edits.has(hero.id)
        return (
          <li
            key={hero.id}
            className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2", edited && "bg-(--aov-warning-soft)")}
          >
            <span className="type-meta w-8 shrink-0 text-center tabular-nums">{hero.rank ?? "–"}</span>
            {known?.head ? (
              <img src={known.head} alt="" className="size-9 shrink-0 rounded-md object-cover" loading="lazy" />
            ) : (
              <span className="type-label grid size-9 shrink-0 place-items-center rounded-md bg-muted" aria-hidden>
                {(known?.name ?? hero.code).charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-[1_1_10rem]">
              <p className="type-body truncate">{known?.name ?? hero.code}</p>
              <p className="type-meta truncate">
                {kitSummary(hero)} · gợi ý mức {hero.suggestedTier}
              </p>
            </div>
            <TierPicker
              name={known?.name ?? hero.code}
              value={tier}
              suggested={hero.suggestedTier}
              disabled={!canWrite}
              onPick={(next) => onPick(hero, next)}
            />
          </li>
        )
      })}
    </ol>
  )
}

function TierPicker({
  name,
  value,
  suggested,
  disabled,
  onPick,
}: {
  name: string
  value: number | null
  suggested: number
  disabled: boolean
  onPick: (tier: number | null) => void
}) {
  return (
    <div role="radiogroup" aria-label={`Mức của ${name}`} className="ml-auto flex shrink-0 items-center gap-1">
      {TIERS.map((tier) => (
        <button
          key={tier}
          type="button"
          role="radio"
          aria-checked={value === tier}
          disabled={disabled}
          title={tier === suggested ? "Máy gợi ý mức này" : undefined}
          onClick={() => onPick(tier)}
          className={cn(
            "type-label grid size-8 cursor-pointer place-items-center rounded-md border tabular-nums transition-colors disabled:cursor-default",
            value === tier
              ? "border-primary bg-primary text-primary-foreground"
              : "bg-background hover:bg-muted disabled:hover:bg-background",
            value !== tier && tier === suggested && "border-dashed border-primary",
          )}
        >
          {tier}
        </button>
      ))}
      <button
        type="button"
        aria-label={`Bỏ mức của ${name}`}
        disabled={disabled || value == null}
        onClick={() => onPick(null)}
        className="grid size-8 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-muted disabled:invisible"
      >
        <X className="size-4" />
      </button>
    </div>
  )
}
