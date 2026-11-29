import { useMemo, useState } from "react"
import { useSearchParams } from "react-router"
import { ListOrdered } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@aov/ui/components/select"
import { HERO_TRAITS, HERO_TRAIT_GROUPS, type HeroTraitGroup } from "@aov/ui/lib/hero-traits"
import { useSession } from "@/app/auth/auth-gate"
import { confirmDiscard } from "@/components/confirm-dialog"
import { Page, PageHeader } from "@/components/page-header"
import { errorMessage } from "@/lib/api/errors"
import { usePublicHeroes, type PublicHero } from "@/lib/public-heroes"
import type { TraitOrderHero } from "./trait-order-api"
import { placeRest, sameOrder, savedOrder, waiting } from "./trait-order-model"
import { TraitOrderList } from "./trait-order-list"
import { TraitOrderPaste } from "./trait-order-paste"
import { useSaveTraitOrder, useTraitOrderBoard } from "./use-trait-order"

const REGION = "VN"
const byCode = (heroes: PublicHero[]) => new Map(heroes.map((hero) => [hero.code, hero] as const))

/**
 * Where each hero stands among the heroes that have a kit trait (ADR-040). An editor puts the heroes of each trait in
 * order by hand, strongest first, and the Wiki shows that place as the hero's rank; a hero without a place shows no
 * rank. The heroes still waiting are lined up by what their kits say, so they can be placed in one go and corrected.
 */
export function TraitOrderPage() {
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState<{ code: string; order: string[] } | null>(null)
  const canWrite = useSession().actor?.capabilities.includes("hero:write") ?? false
  const board = useTraitOrderBoard(REGION)
  const names = usePublicHeroes(byCode)
  const save = useSaveTraitOrder()

  const group = (params.get("group") as HeroTraitGroup | null) ?? "DAMAGE"
  const traits = HERO_TRAITS.filter((trait) => trait.group === group)
  const trait = traits.find((entry) => entry.code === params.get("trait")) ?? traits[0]!
  const code = trait.code
  const boards = useMemo(
    () => new Map((board.data?.traits ?? []).map((entry) => [entry.code, entry] as const)),
    [board.data],
  )
  const heroes: readonly TraitOrderHero[] = boards.get(code)?.heroes ?? []
  const saved = savedOrder(heroes)
  const order = draft?.code === code ? draft.order : saved
  const dirty = !sameOrder(order, saved)
  const rest = waiting(heroes, order).length
  const nameOf = (hero: TraitOrderHero) => names.data?.get(hero.code)?.name ?? hero.code

  async function go(next: { group?: HeroTraitGroup; trait?: string }) {
    if (
      dirty &&
      !(await confirmDiscard({
        title: "Bỏ thứ tự chưa lưu?",
        description: `Những chỗ vừa sắp ở ${trait.vi} sẽ mất.`,
      }))
    )
      return
    setDraft(null)
    setParams((current) => {
      const query = new URLSearchParams(current)
      if (next.group) query.set("group", next.group)
      if (next.trait) query.set("trait", next.trait)
      else query.delete("trait")
      return query
    })
  }

  function store() {
    const revision = boards.get(code)?.revision
    if (revision == null) return
    save.mutate(
      { code, heroes: order, revision },
      {
        onSuccess: () => {
          setDraft(null)
          toast.success(`Đã lưu thứ tự ${trait.vi}.`)
        },
        onError: (cause) => toast.error(errorMessage(cause)),
      },
    )
  }

  const placedCount = (entry: string) => (boards.get(entry)?.heroes ?? []).filter((hero) => hero.rank != null).length
  const heroCount = (entry: string) => boards.get(entry)?.heroes.length ?? 0

  return (
    <Page>
      <PageHeader
        title="Thứ tự đặc điểm"
        description="Sắp tướng của từng đặc điểm, mạnh nhất lên đầu. Wiki chỉ hiện hạng cho tướng đã xếp."
        actions={
          canWrite && (
            <>
              <Button variant="outline" disabled={!dirty || save.isPending} onClick={() => setDraft(null)}>
                Bỏ thay đổi
              </Button>
              <Button disabled={!dirty || save.isPending} onClick={store}>
                Lưu thứ tự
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
            {traits.map((entry) => (
              <li key={entry.code}>
                <button
                  type="button"
                  aria-current={entry.code === code || undefined}
                  onClick={() => void go({ trait: entry.code })}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left hover:bg-muted aria-[current]:bg-muted"
                >
                  <span className="type-body min-w-0 truncate">{entry.vi}</span>
                  <span className="type-meta shrink-0 tabular-nums">
                    {placedCount(entry.code)}/{heroCount(entry.code)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-[900px]:hidden">
          <Select value={code} onValueChange={(next) => void go({ trait: next })}>
            <SelectTrigger aria-label="Đặc điểm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {traits.map((entry) => (
                <SelectItem key={entry.code} value={entry.code}>
                  {entry.vi} · {placedCount(entry.code)}/{heroCount(entry.code)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <section aria-label={`Thứ tự ${trait.vi}`} className="min-w-0 space-y-3">
          {canWrite && !!heroes.length && (
            <div className="flex flex-wrap items-center gap-2">
              {rest > 0 && (
                <Button size="sm" variant="outline" onClick={() => setDraft({ code, order: placeRest(order, heroes) })}>
                  <ListOrdered className="size-4" />
                  Xếp nốt {rest} tướng theo gợi ý
                </Button>
              )}
              <TraitOrderPaste
                traitName={trait.vi}
                heroes={heroes}
                nameOf={nameOf}
                disabled={save.isPending}
                onApply={(next) => setDraft({ code, order: next })}
              />
            </div>
          )}
          {board.isLoading ? (
            <p className="type-meta py-6 text-center">Đang tải…</p>
          ) : board.isError ? (
            <p className="type-meta py-6 text-center text-destructive">Không tải được thứ tự đặc điểm.</p>
          ) : (
            <TraitOrderList
              heroes={heroes}
              order={order}
              names={names.data ?? new Map()}
              canWrite={canWrite && !save.isPending}
              onChange={(next) => setDraft({ code, order: next })}
            />
          )}
        </section>
      </div>
    </Page>
  )
}
