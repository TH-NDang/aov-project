import { useMemo, useState } from "react"
import { useSearchParams } from "react-router"
import { Button } from "@aov/ui/components/button"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@aov/ui/components/select"
import { HERO_TRAITS, HERO_TRAIT_GROUPS, type HeroTraitGroup } from "@aov/ui/lib/hero-traits"
import { useSession } from "@/app/auth/auth-gate"
import { confirmDiscard } from "@/components/confirm-dialog"
import { Page, PageHeader } from "@/components/page-header"
import { usePublicHeroes, type PublicHero } from "@/lib/public-heroes"
import type { TraitTierHero } from "./trait-tiers-api"
import { acceptSuggestions, pickTier, tierChanges, tierCounts, untiered, type TierEdits } from "./trait-tiers-model"
import { TraitTierList } from "./trait-tier-list"
import { useSaveTraitTiers, useTraitTierBoard } from "./use-trait-tiers"

const REGION = "VN"
const byCode = (heroes: PublicHero[]) => new Map(heroes.map((hero) => [hero.code, hero] as const))

/**
 * How strong each kit trait is in each hero, from 1 to 5, compared with the other heroes that have it (ADR-040). The
 * Wiki ranks the heroes of a trait by these tiers and orders equal tiers by what the kits say; a hero without a tier
 * shows no rank. The machine suggests a tier from the kit, which an editor accepts or changes.
 */
export function TraitTiersPage() {
  const [params, setParams] = useSearchParams()
  const [edits, setEdits] = useState<TierEdits>(new Map())
  const canWrite = useSession().actor?.capabilities.includes("hero:write") ?? false
  const board = useTraitTierBoard(REGION)
  const names = usePublicHeroes(byCode)
  const save = useSaveTraitTiers()

  const group = (params.get("group") as HeroTraitGroup | null) ?? "DAMAGE"
  const traits = HERO_TRAITS.filter((trait) => trait.group === group)
  const code = traits.some((trait) => trait.code === params.get("trait")) ? params.get("trait")! : traits[0]!.code
  const heroesOf = useMemo(
    () => new Map((board.data?.traits ?? []).map((entry) => [entry.code, entry.heroes] as const)),
    [board.data],
  )
  const heroes: readonly TraitTierHero[] = heroesOf.get(code) ?? []
  const changes = tierChanges(heroes, edits)
  const missing = untiered(heroes, edits)

  async function go(next: { group?: HeroTraitGroup; trait?: string }) {
    if (
      changes.length &&
      !(await confirmDiscard({
        title: `Bỏ ${changes.length} mức chưa lưu?`,
        description: "Các mức vừa chọn ở đặc điểm này sẽ mất.",
      }))
    )
      return
    setEdits(new Map())
    setParams((current) => {
      const query = new URLSearchParams(current)
      if (next.group) query.set("group", next.group)
      if (next.trait) query.set("trait", next.trait)
      else query.delete("trait")
      return query
    })
  }

  const ranked = (trait: string) => (heroesOf.get(trait) ?? []).filter((hero) => hero.tier != null).length

  return (
    <Page>
      <PageHeader
        title="Mức đặc điểm"
        description="Chấm mức 1–5 cho mỗi tướng so với các tướng cùng có đặc điểm. Wiki chỉ xếp hạng tướng đã có mức."
        actions={
          canWrite && (
            <>
              <Button
                variant="outline"
                disabled={!changes.length || save.isPending}
                onClick={() => setEdits(new Map())}
              >
                Bỏ thay đổi
              </Button>
              <Button
                disabled={!changes.length || save.isPending}
                onClick={() => save.mutate({ code, changes }, { onSuccess: () => setEdits(new Map()) })}
              >
                {changes.length ? `Lưu ${changes.length} mức` : "Lưu"}
              </Button>
            </>
          )
        }
      />

      <FilterTabs label="Nhóm đặc điểm">
        {HERO_TRAIT_GROUPS.map((entry) => (
          <FilterTab key={entry.key} active={entry.key === group} onClick={() => void go({ group: entry.key })}>
            {entry.vi}
          </FilterTab>
        ))}
      </FilterTabs>

      <div className="grid gap-4 min-[900px]:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label="Đặc điểm" className="hidden self-start min-[900px]:sticky min-[900px]:top-4 min-[900px]:block">
          <ul className="space-y-1">
            {traits.map((trait) => {
              const all = heroesOf.get(trait.code)?.length ?? 0
              return (
                <li key={trait.code}>
                  <button
                    type="button"
                    aria-current={trait.code === code || undefined}
                    onClick={() => void go({ trait: trait.code })}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left hover:bg-muted aria-[current]:bg-muted"
                  >
                    <span className="type-body min-w-0 truncate">{trait.vi}</span>
                    <span className="type-meta shrink-0 tabular-nums">
                      {ranked(trait.code)}/{all}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="min-[900px]:hidden">
          <Select value={code} onValueChange={(next) => void go({ trait: next })}>
            <SelectTrigger aria-label="Đặc điểm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {traits.map((trait) => (
                <SelectItem key={trait.code} value={trait.code}>
                  {trait.vi} · {ranked(trait.code)}/{heroesOf.get(trait.code)?.length ?? 0}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <section aria-label="Mức của từng tướng" className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="type-meta tabular-nums">
              {tierCounts(heroes, edits)
                .map((entry) => `Mức ${entry.tier}: ${entry.count}`)
                .join(" · ")}
              {` · Chưa chấm: ${missing}`}
            </p>
            {canWrite && missing > 0 && (
              <Button
                size="sm"
                variant="outline"
                className="ml-auto"
                onClick={() => setEdits(acceptSuggestions(heroes, edits))}
              >
                Nhận gợi ý cho {missing} tướng
              </Button>
            )}
          </div>
          {board.isLoading ? (
            <p className="type-meta py-6 text-center">Đang tải…</p>
          ) : board.isError ? (
            <p className="type-meta py-6 text-center text-destructive">Không tải được mức đặc điểm.</p>
          ) : (
            <TraitTierList
              heroes={heroes}
              names={names.data ?? new Map()}
              edits={edits}
              canWrite={canWrite}
              onPick={(hero, tier) => setEdits(pickTier(edits, hero, tier))}
            />
          )}
        </section>
      </div>
    </Page>
  )
}
