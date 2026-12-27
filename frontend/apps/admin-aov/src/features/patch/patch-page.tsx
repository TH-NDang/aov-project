import { useState } from "react"
import { useSearchParams } from "react-router"
import { GitCompareArrows, Plus } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { useSession } from "@/app/auth/auth-gate"
import { confirmDiscard } from "@/components/confirm-dialog"
import { PageLeaveGuard } from "@/components/page-leave-guard"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { ToolSheet } from "@/components/tool-sheet"
import {
  useContentLocale,
  usePublicationOverview,
  type PublicationOverview,
  type Variant,
} from "@/features/publishing/api/publication-overview"
import { useCatalogScopePreference } from "@/features/publishing/components/catalog/catalog-scope-memory"
import { PatchSourcesButton } from "@/features/publishing/components/patch-changes/patch-sources"
import {
  PatchAdditionalEditor,
  PatchAdditionalNotes,
} from "@/features/publishing/components/setup/patch-additional-notes"
import { onTestServer } from "@/features/publishing/components/setup/patch-test-server"
import { PatchReleaseForm } from "@/features/publishing/components/setup/shared-version-setup"
import { currentCatalogScope, resolveCatalogScope } from "@/lib/catalog-scope"
import { useCreateDefaultRuleset } from "./create-default-ruleset"
import { CreateSheet, type Creating } from "./create-sheet"
import { HeroChanges } from "./hero-changes"
import { MarketsSheet } from "./markets-sheet"
import { patchesBySeason, patchName, patchState } from "./patch-names"
import { PatchCompare } from "./patch-compare"
import { PatchPicker } from "./patch-picker"
import { PatchTools } from "./patch-tools"
import { useHeroDrafts, type HeroDrafts } from "./use-hero-drafts"
import { PATCH_DOMAINS, usePatchCounts, type PatchDomain } from "./use-patch-counts"
import { WarehouseChanges } from "./warehouse-changes"
import "./patch-page.css"

/** The patch the address or the last visit asks for; a season alone stands for its newest patch. */
function usePatch(data: PublicationOverview | undefined): Variant | undefined {
  const [params] = useSearchParams()
  const requested = useCatalogScopePreference(data, {
    seasonId: params.get("season") ?? "",
    variantId: params.get("patch") ?? "",
  })
  if (!data) return undefined
  const scope = resolveCatalogScope(data, requested)
  const newest = patchesBySeason(data).find(({ season }) => season?.id === scope.seasonId)?.patches[0]
  const variantId = scope.variantId || newest?.id || currentCatalogScope(data).variantId
  return data.variants.find((patch) => patch.id === variantId)
}

/**
 * Everything one patch did, filled in on one page: pick the patch, then go through its heroes, items and notes. What a
 * patch needs once, such as its schedule and its videos, is in the menu.
 */
export function PatchPage() {
  const overview = usePublicationOverview()
  const locale = useContentLocale()
  const capabilities = useSession().actor?.capabilities ?? []
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState<Creating>(null)
  const createRuleset = useCreateDefaultRuleset()
  const data = overview.data
  const variant = usePatch(data)
  const drafts = useHeroDrafts(variant?.id ?? "", locale)
  const canWrite = capabilities.includes("patch:write")
  const domain = PATCH_DOMAINS.find(({ key }) => key === params.get("domain"))?.key ?? "heroes"

  /** Sets what is given, drops what is empty, and lets go of the hero that was open. */
  const show = (values: Record<string, string>, replace = true) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries({ hero: "", open: "", ...values })) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace, preventScrollReset: true },
    )
  const pick = (patch: Variant) => show({ season: patch.seasonId ?? "", patch: patch.id })
  /** What lies over the page is in the address, so a link leads to it and going back returns to it. */
  const showTab = (tab: "markets" | "compare" | "") =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (tab) next.set("tab", tab)
        else next.delete("tab")
        return next
      },
      { preventScrollReset: true },
    )
  const testing = !!data && !!variant && onTestServer(variant, data)

  return (
    <div className="pat-page">
      <PageLeaveGuard
        dirty={drafts.unsaved}
        ask={() =>
          confirmDiscard({
            title: "Rời trang khi chưa lưu?",
            description: "Những thay đổi của tướng chưa lưu sẽ mất.",
          })
        }
      />
      <header className="pat-head" data-opened={params.has("open") || undefined}>
        <h1 className="type-page-title">Patch</h1>
        {data && (
          <PatchPicker data={data} variant={variant} onPick={pick} onCreate={canWrite ? setCreating : undefined} />
        )}
        {testing && (
          <Button type="button" variant="outline" className="pat-compare" onClick={() => showTab("compare")}>
            <GitCompareArrows aria-hidden /> So với bản chính
          </Button>
        )}
        {data && variant && (
          <Domains variant={variant} locale={locale} active={domain} onPick={(key) => show({ domain: key })} />
        )}
        {data && (
          <div className="pat-tools">
            {variant && <PatchStateLine variant={variant} data={data} />}
            {variant?.status === "DRAFT" && <PatchReleaseForm variant={variant} data={data} />}
            {variant && <PatchSourcesButton variantId={variant.id} canEdit={canWrite} />}
            <PatchTools
              variant={variant}
              data={data}
              locale={locale}
              onMarkets={() => showTab("markets")}
              onCreateRuleset={
                capabilities.includes("region:admin") && !data.rulesets.length
                  ? () => createRuleset.mutate(data.markets)
                  : undefined
              }
            />
          </div>
        )}
      </header>
      {overview.isPending && <LoadingState className="pat-body" />}
      {overview.isLoadingError && (
        <ErrorState className="pat-body" error={overview.error} onRetry={() => void overview.refetch()} />
      )}
      {data && variant && (
        <Domain key={variant.id} domain={domain} variant={variant} data={data} locale={locale} drafts={drafts} />
      )}
      {data && !variant && (
        <div className="pat-body pat-none">
          <EmptyState>Chưa có patch nào.</EmptyState>
          {canWrite && (
            <Button type="button" onClick={() => setCreating("patch")}>
              <Plus aria-hidden /> Tạo patch
            </Button>
          )}
        </div>
      )}
      {data && (
        <>
          <CreateSheet creating={creating} data={data} onClose={() => setCreating(null)} onMade={pick} />
          <MarketsSheet
            open={params.get("tab") === "markets"}
            onClose={() => showTab("")}
            data={data}
            variant={variant}
            locale={locale}
          />
          <ToolSheet
            title={variant ? `${patchName(variant)} so với bản chính` : ""}
            open={testing && params.get("tab") === "compare"}
            onClose={() => showTab("")}
          >
            {testing && <PatchCompare variant={variant} locale={locale} />}
          </ToolSheet>
        </>
      )}
    </div>
  )
}

function PatchStateLine({ variant, data }: { variant: Variant; data: PublicationOverview }) {
  const state = patchState(variant, data)
  return state && <span className="type-meta">{state}</span>
}

function Domains({
  variant,
  locale,
  active,
  onPick,
}: {
  variant: Variant
  locale: string
  active: PatchDomain
  onPick: (domain: PatchDomain) => void
}) {
  const counts = usePatchCounts(variant, locale)
  return (
    <FilterTabs label="Nội dung patch" className="pat-domains">
      {PATCH_DOMAINS.map(({ key, title }) => (
        <FilterTab key={key} active={key === active} count={counts[key]} onClick={() => onPick(key)}>
          {title}
        </FilterTab>
      ))}
    </FilterTabs>
  )
}

function Domain({
  domain,
  variant,
  data,
  locale,
  drafts,
}: {
  domain: PatchDomain
  variant: Variant
  data: PublicationOverview
  locale: string
  drafts: HeroDrafts
}) {
  const canWrite = useSession().actor?.capabilities.includes("patch:write")
  if (domain === "heroes") return <HeroChanges variant={variant} data={data} locale={locale} drafts={drafts} />
  if (domain === "general") {
    const Notes = canWrite ? PatchAdditionalEditor : PatchAdditionalNotes
    return (
      <div className="pat-body">
        <div className="pat-notes">
          <Notes variantId={variant.id} locale={locale} />
        </div>
      </div>
    )
  }
  return (
    <div className="pat-body">
      <WarehouseChanges key={domain} kind={domain} variant={variant} data={data} locale={locale} />
    </div>
  )
}
