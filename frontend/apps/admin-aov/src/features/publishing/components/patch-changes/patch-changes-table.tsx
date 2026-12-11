import { HeroCatalog } from "../catalog/hero-catalog"
import { Tabs, TabsTrigger, TabsContent } from "@aov/ui/components/tabs"
import { ScrollableTabsList } from "@/components/scrollable-tabs-list"
import { WarehousePatchChanges } from "../../../warehouse/components/history/warehouse-patch-changes"
import { WarehouseOrderPicker } from "../../../warehouse/components/secondary/warehouse-order-picker"
import { HeroOverallAssessment, InlineAssessment } from "../assessment/hero-overall-assessment"
import { HeroChangeReason } from "../assessment/hero-change-reason"
import { Fragment, createContext, useContext, useMemo, useState } from "react"
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query"
import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table"
import { ArrowUpRight, ChevronRight, FilePlus2, Newspaper, Pencil, Table2 } from "lucide-react"
import { Link, useSearchParams } from "react-router"
import { Button } from "@aov/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@aov/ui/components/dropdown-menu"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@aov/ui/components/sheet"
import { backendRequest } from "@/app/auth/session"
import { useSession } from "@/app/auth/auth-gate"
import { useIsWide } from "@/hooks/use-media-query"
import { errorMessage, isApiError } from "@/lib/api/errors"
import { MarketBadge } from "../setup/market-badge"
import { AovNavIcon } from "@/app/aov-nav-icon"
import { HeroAsset } from "@/features/publishing/components/editing/hero-asset"
import {
  changeDomain,
  isGameplayChange,
  type CatalogChange,
} from "../../../warehouse/components/history/catalog-changes"
import { phaseLabels, type PublicationOverview } from "../../api/publication-overview"
import { dateLabel } from "@/lib/schedule-date"
import { ChangeLines, SourceBadge, type RecordedChangeSet } from "./patch-change-lines"
import { HeroChangeSummary } from "./hero-change-badges"
import { PatchChangeEditor } from "./patch-change-editor"
import { isFixOnly, rowsFromRecorded } from "../../model/patch-changes/patch-change-model"
import { HeroFixList } from "./hero-fix-list"
import { HeroPatchNotes, useHeroAtPatch } from "./hero-patch-notes"
import { ViewSwitch, type ViewOption } from "@/components/view-switch"
import { PatchSourceStrip } from "./patch-sources"
import {
  RecordPatchNotesSheet,
  useHeroEntries,
  PatchNoteIcon,
  noteDomainKeys,
  patchNoteDomains,
  type PatchNoteDomain,
} from "./patch-notes-sheet"
import { PatchAdditionalNotes } from "../setup/patch-additional-notes"
import { publishingKeys } from "@/lib/api/publishing-api"
import { changeFormNote } from "../../model/hero-forms-model"
import { warehouseKeys } from "../../../warehouse/api/warehouse-api"

type ChangeSet = RecordedChangeSet
const warehouseDomains = ["items", "enchantments", "arcana", "spells"] as const
const changeDomains = [
  { id: "heroes", label: "Tướng" },
  { id: "items", label: "Trang bị" },
  { id: "enchantments", label: "Phù hiệu" },
  { id: "arcana", label: "Ngọc" },
  { id: "spells", label: "Phụ trợ" },
] as const
function heroChangesOptions(variantId: string, locale: string) {
  return {
    queryKey: publishingKeys.patchChanges(variantId, locale),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      backendRequest<ChangeSet[]>(
        `/admin/patch-variants/${variantId}/hero-changes?locale=${encodeURIComponent(locale)}`,
        { signal },
      ),
    staleTime: 60000,
  }
}
type HeroEntry = ReturnType<typeof useHeroEntries>[number]
function PatchHeroIdentity({
  change,
  hero,
  formNote,
  onOpen,
}: {
  change: ChangeSet
  hero?: HeroEntry
  formNote?: string | null
  onOpen: () => void
}) {
  const name = hero?.name ?? change.heroCode
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Xem thay đổi ${name}`}
      className="group flex w-full min-w-36 items-center gap-2 rounded-md text-left focus-visible:outline-2 focus-visible:outline-ring"
    >
      <HeroAsset id={hero?.iconAssetId} alt={name} className="size-9 shrink-0 rounded-lg" frameAspectRatio={1} />
      <span className="min-w-0 flex-1">
        <span className="type-body block">{name}</span>
        <span className="type-meta block">{formNote ?? change.heroCode}</span>
      </span>
      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
    </button>
  )
}
const features = tableFeatures({})
const helper = createColumnHelper<typeof features, ChangeSet>()

/** What the table's cells read at render time, so the columns themselves never change identity. */
interface HeroTableCells {
  heroById: Map<string, HeroEntry>
  /** Every change of the patch, so a holder's own change is known as the part its forms share. */
  rows: readonly ChangeSet[]
  overview: PublicationOverview
  markets: PublicationOverview["releases"]
  variantId: string
  locale: string
  canAssess: boolean
  open: (change: ChangeSet) => void
}
const HeroTableCellsContext = createContext<HeroTableCells | null>(null)
function useHeroTableCells() {
  const value = useContext(HeroTableCellsContext)
  if (!value) throw new Error("Hero table cells need their context.")
  return value
}

function HeroIdentityCell({ change }: { change: ChangeSet }) {
  const { heroById, rows, open } = useHeroTableCells()
  return (
    <PatchHeroIdentity
      change={change}
      hero={heroById.get(change.heroId)}
      formNote={changeFormNote(change, rows, (id) => heroById.get(id)?.name)}
      onOpen={() => open(change)}
    />
  )
}

function HeroKindCell({ change }: { change: ChangeSet }) {
  const { heroById, overview, variantId, locale, canAssess, open } = useHeroTableCells()
  if (canAssess)
    return <InlineAssessment change={change} heroName={heroById.get(change.heroId)?.name ?? change.heroCode} />
  return (
    <HeroChangeSummary
      overallKind={change.overallKind ?? null}
      summary={change.summary || `${change.changes.length} mục thay đổi`}
      patchLabel={overview.variants.find((variant) => variant.id === variantId)?.patchCode}
      showPatchLabel={false}
      actualLocale={change.actualLocale}
      locale={locale}
      onOpen={() => open(change)}
    />
  )
}

function HeroContentCell({ change }: { change: ChangeSet }) {
  const { heroById, locale, open } = useHeroTableCells()
  return (
    <div className="space-y-1">
      <button
        type="button"
        className="type-body inline-flex items-center gap-1 rounded text-left hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        onClick={() => open(change)}
        aria-label={`Xem ${change.changes.length} thay đổi của ${heroById.get(change.heroId)?.name ?? change.heroCode}`}
      >
        {change.changes.length} thay đổi
        <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
      </button>
      {/* Patch notes name their links once, above the table; only a change read from two snapshots says so. */}
      {change.sourceKind !== "PATCH_NOTES" && (
        <div>
          <SourceBadge change={change} />
        </div>
      )}
      {change.actualLocale && change.actualLocale !== locale && (
        <span className="block text-xs text-muted-foreground">Ngôn ngữ dự phòng: {change.actualLocale}</span>
      )}
    </div>
  )
}

function HeroMarketsCell() {
  const { overview, markets, locale } = useHeroTableCells()
  return (
    <div className="flex flex-wrap gap-1">
      {markets.map((r) => {
        const m = overview.markets.find((m) => m.id === r.regionId)
        if (!m) return null
        return (
          <MarketBadge
            key={r.id}
            code={m.code}
            name={m.displayName}
            detail={`${phaseLabels[r.phase]}, ${dateLabel(r.effectiveOn ?? r.effectiveAt, locale)}`}
          />
        )
      })}
    </div>
  )
}

const heroIdentityColumn = helper.accessor("heroCode", {
  header: "Tướng",
  cell: ({ row }) => <HeroIdentityCell change={row.original} />,
})
const heroKindColumn = helper.display({
  id: "kind",
  header: "Đánh giá",
  cell: ({ row }) => <HeroKindCell change={row.original} />,
})
const heroContentColumn = helper.display({
  id: "summary",
  header: "Nội dung",
  cell: ({ row }) => <HeroContentCell change={row.original} />,
})
const heroMarketsColumn = helper.display({ id: "markets", header: "Thị trường", cell: () => <HeroMarketsCell /> })
const heroColumns = helper.columns([heroIdentityColumn, heroKindColumn, heroContentColumn])
const heroColumnsWithMarkets = helper.columns([
  heroIdentityColumn,
  heroKindColumn,
  heroContentColumn,
  heroMarketsColumn,
])

const empty: ChangeSet[] = []

/** A patch's heroes as the Wiki's patch page lists them, or as a table to assess them quickly. */
type HeroView = "notes" | "table"
const HERO_VIEWS: ViewOption<HeroView>[] = [
  { value: "notes", label: "Như Wiki", Icon: Newspaper },
  { value: "table", label: "Bảng", Icon: Table2 },
]

/**
 * Arranges the heroes of a patch: the order is kept for Admin and the public patch page. A hero recorded later goes
 * first until the next arrangement.
 */
function HeroOrderButton({
  variantId,
  rows,
  heroById,
}: {
  variantId: string
  rows: ChangeSet[]
  heroById: Map<string, HeroEntry>
}) {
  const client = useQueryClient()
  return (
    <WarehouseOrderPicker
      label="Sắp xếp tướng"
      items={rows.map((change) => {
        const hero = heroById.get(change.heroId)
        return { id: change.id, name: hero?.name ?? change.heroCode, iconAssetId: hero?.iconAssetId ?? null }
      })}
      onSave={async (changeSetIds) => {
        try {
          await backendRequest(`/admin/patch-variants/${variantId}/hero-changes/order`, {
            method: "PUT",
            body: JSON.stringify({ changeSetIds }),
          })
        } catch (cause) {
          if (!isApiError(cause, "HERO_PATCH_CHANGE_CONFLICT")) throw cause
          await client.invalidateQueries({ queryKey: publishingKeys.allPatchChanges })
          throw new Error(
            "Danh sách tướng của patch vừa thay đổi. Đóng hộp này rồi mở lại để sắp xếp theo danh sách mới.",
          )
        }
        await client.invalidateQueries({ queryKey: publishingKeys.allPatchChanges })
      }}
    />
  )
}
function HeroPatchChangesTable({
  variantId,
  overview,
  locale,
}: {
  variantId: string
  overview: PublicationOverview
  locale: string
}) {
  const [selected, setSelected] = useState<ChangeSet | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const canAssess = useSession().actor?.capabilities.includes("patch:write") ?? false
  const wide = useIsWide()
  const query = useQuery(heroChangesOptions(variantId, locale))
  const heroes = useHeroEntries(locale)
  const heroById = useMemo(() => new Map(heroes.map((hero) => [hero.id, hero])), [heroes])
  const detail = query.data?.find((row) => row.id === selected?.id) ?? selected
  const { revisionId: detailRevisionId, reference: detailReference } = useHeroAtPatch(detail, overview, variantId)
  const [params, setParams] = useSearchParams()
  const view: HeroView = params.get("heroView") === "table" ? "table" : "notes"
  const setView = (next: HeroView) =>
    setParams(
      (current) => {
        const copy = new URLSearchParams(current)
        if (next === "table") copy.set("heroView", "table")
        else copy.delete("heroView")
        return copy
      },
      { replace: true, preventScrollReset: true },
    )
  const markets = overview.releases.filter(
    (r) => r.variantId === variantId && (r.status === "SCHEDULED" || r.phase === "AWAITING_CONFIRMATION"),
  )
  const columns = markets.length ? heroColumnsWithMarkets : heroColumns
  const rows = query.data ?? empty
  const cells = useMemo<HeroTableCells>(
    () => ({ heroById, rows, overview, markets, variantId, locale, canAssess, open: setSelected }),
    [heroById, rows, overview, markets, variantId, locale, canAssess],
  )
  const balance = useMemo(() => rows.filter((row) => !isFixOnly(row)), [rows])
  const fixes = useMemo(() => rows.filter(isFixOnly), [rows])
  const table = useTable({ features, columns, data: balance, getRowId: (row) => row.id })
  const detailHero = detail ? heroById.get(detail.heroId) : undefined
  const editing = canAssess && !!detail && editingId === detail.id
  return (
    <div className="space-y-3">
      {query.isPending ? (
        <p role="status" className="p-4 text-sm">
          Đang tải thay đổi…
        </p>
      ) : query.error ? (
        <div role="alert" className="p-4 text-sm text-destructive">
          {errorMessage(query.error)}{" "}
          <Button variant="ghost" onClick={() => void query.refetch()}>
            Thử lại
          </Button>
        </div>
      ) : !query.data?.length ? (
        <p className="p-4 text-sm text-muted-foreground">
          Chưa ghi nhận thay đổi tướng. Bản nhập dữ liệu không tự tạo lịch sử thay đổi.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {balance.length > 0 ? (
              <ViewSwitch label="Cách xem thay đổi" value={view} options={HERO_VIEWS} onChange={setView} compact />
            ) : (
              <span />
            )}
            {canAssess && query.data.length > 1 && (
              <HeroOrderButton variantId={variantId} rows={query.data} heroById={heroById} />
            )}
          </div>
          {view === "notes" ? (
            <HeroPatchNotes
              rows={balance}
              fixes={fixes}
              heroById={heroById}
              overview={overview}
              variantId={variantId}
              locale={locale}
              canEdit={canAssess}
              onOpen={setSelected}
            />
          ) : (
            <>
              {balance.length > 0 && (
                <div className="overflow-x-auto">
                  <HeroTableCellsContext.Provider value={cells}>
                    <table className="w-full min-w-[520px] text-sm">
                      <thead className="bg-muted/40">
                        <tr>
                          {table.getHeaderGroups()[0]?.headers.map((h) => (
                            <th
                              key={h.id}
                              className={`type-label px-3 py-2 text-left text-muted-foreground ${h.column.id === "heroCode" ? "sticky left-0 z-10 min-w-40 bg-muted" : ""}`}
                            >
                              <table.FlexRender header={h} />
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {table.getRowModel().rows.map((row) => (
                          <tr key={row.id} className="border-t border-border/60 align-middle hover:bg-muted/20">
                            {row.getAllCells().map((cell) => (
                              <td
                                key={cell.id}
                                className={`px-3 py-3 ${cell.column.id === "heroCode" ? "sticky left-0 z-10 bg-card" : ""}`}
                              >
                                <table.FlexRender cell={cell} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </HeroTableCellsContext.Provider>
                </div>
              )}
              {fixes.length > 0 && <HeroFixList rows={fixes} heroById={heroById} onOpen={setSelected} />}
            </>
          )}
        </>
      )}
      <Sheet
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null)
            setEditingId(null)
          }
        }}
      >
        <SheetContent
          side={wide ? "right" : "bottom"}
          className={wide ? "w-[min(640px,94vw)] sm:max-w-none" : "max-h-[85dvh] rounded-t-2xl"}
        >
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <HeroAsset id={detailHero?.iconAssetId} alt="" className="size-8 rounded-md" frameAspectRatio={1} />
              {detailHero?.name ?? detail?.heroCode}
            </SheetTitle>
            <SheetDescription>{detail?.summary || "Chi tiết thay đổi gameplay đã ghi nhận"}</SheetDescription>
            {detail && <SourceBadge change={detail} />}
          </SheetHeader>
          <div className="space-y-3 overflow-y-auto px-4 pb-6">
            {detail && editing ? (
              detailRevisionId && detailReference.isPending ? (
                <p role="status" className="text-sm text-muted-foreground">
                  Đang tải dữ liệu tướng…
                </p>
              ) : (
                <PatchChangeEditor
                  key={detail.id}
                  source={detail.sourceKind ?? "SNAPSHOT"}
                  heroId={detail.heroId}
                  variantId={variantId}
                  locale={locale}
                  reference={detailReference.data?.content ?? null}
                  fromRevisionId={detail.fromHeroRevisionId}
                  toRevisionId={detail.toHeroRevisionId}
                  initialRows={rowsFromRecorded(detail.changes)}
                  editing={{ changeSetId: detail.id, summary: detail.summary ?? "" }}
                  onCancel={() => setEditingId(null)}
                  onSaved={() => setEditingId(null)}
                />
              )
            ) : (
              <>
                {detail && <HeroOverallAssessment key={`${detail.id}-${detail.assessmentVersion}`} change={detail} />}
                {detail && (
                  <HeroChangeReason
                    key={`${detail.id}-${detail.reason?.locale}-${detail.reason?.version ?? 0}`}
                    change={detail}
                    locale={locale}
                  />
                )}
                {detail && (
                  <ChangeLines
                    changes={detail.changes}
                    content={detailReference.data?.content}
                    heroId={detail.heroId}
                    locale={locale}
                  />
                )}
                {detail && (
                  <div className="flex flex-wrap gap-2">
                    {canAssess && (
                      <Button type="button" onClick={() => setEditingId(detail.id)}>
                        <Pencil className="size-4" /> Sửa thay đổi
                      </Button>
                    )}
                    <Button asChild variant="outline">
                      <Link
                        to={
                          detail.toHeroRevisionId
                            ? `/hero/${detail.heroId}?revision=${detail.toHeroRevisionId}`
                            : `/hero/${detail.heroId}?view=patch&atPatch=${variantId}`
                        }
                      >
                        {detail.toHeroRevisionId ? "Mở bản tướng" : "Xem dữ liệu tướng tại patch"}
                        <ArrowUpRight className="size-4" />
                      </Link>
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

export function PatchChangesTable({
  variantId,
  overview,
  locale,
}: {
  variantId: string
  overview: PublicationOverview
  locale: string
}) {
  const [params, setParams] = useSearchParams()
  const [recording, setRecording] = useState<PatchNoteDomain | null>(null)
  const capabilities = useSession().actor?.capabilities ?? []
  const canRecord = capabilities.includes("patch:write")
  const variant = overview.variants.find((v) => v.id === variantId)
  const rulesetId = variant?.rulesetId ?? ""
  const heroes = useQuery(heroChangesOptions(variantId, locale))
  const warehouses = useQueries({
    queries: warehouseDomains.map((kind) => ({
      queryKey: warehouseKeys.changes(kind, rulesetId, locale),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        backendRequest<CatalogChange[]>(
          `/admin/catalog-changes?${new URLSearchParams({ domain: changeDomain[kind], rulesetId, locale })}`,
          { signal },
        ),
      enabled: !!rulesetId,
      staleTime: 60000,
    })),
  })
  const counts = new Map<string, number>([["heroes", new Set(heroes.data?.map((row) => row.heroId) ?? []).size]])
  warehouses.forEach((query, index) => {
    counts.set(
      warehouseDomains[index],
      new Set(
        query.data
          ?.filter((row) => row.patchVariantId === variantId && isGameplayChange(row))
          .map((row) => row.ownerId) ?? [],
      ).size,
    )
  })
  const showAll = params.get("show") === "all"
  const available = showAll ? changeDomains : changeDomains.filter((entry) => (counts.get(entry.id) ?? 0) > 0)
  const domain = available.find((entry) => entry.id === params.get("domain"))?.id ?? available[0]?.id
  const queries = [heroes, ...warehouses]
  const errors = queries.filter((query) => query.isError)
  const sourceUrl = overview.releases.find((release) => release.variantId === variantId && release.sourceUrl)?.sourceUrl
  const recordedHeroIds = useMemo(() => new Set(heroes.data?.map((row) => row.heroId) ?? []), [heroes.data])

  let body
  if (heroes.isPending || (!!rulesetId && warehouses.some((query) => query.isPending)))
    body = (
      <p role="status" className="p-4 text-sm text-muted-foreground">
        Đang kiểm tra các nhóm thay đổi…
      </p>
    )
  else if (!available.length && !errors.length)
    body = <p className="p-4 text-sm text-muted-foreground">Chưa ghi nhận thay đổi gameplay trong patch này.</p>
  else {
    const warning = errors.length > 0 && (
      <div role="alert" className="flex flex-wrap items-center gap-2 p-4 text-sm text-destructive">
        Chưa tải được thay đổi của một số nhóm.
        <Button size="sm" variant="outline" onClick={() => errors.forEach((query) => void query.refetch())}>
          Thử lại
        </Button>
      </div>
    )
    body = !domain ? (
      warning
    ) : (
      <Tabs
        value={domain}
        onValueChange={(value) =>
          setParams(
            (current) => {
              const next = new URLSearchParams(current)
              if (value === "heroes") next.delete("domain")
              else next.set("domain", value)
              return next
            },
            { replace: true, preventScrollReset: true },
          )
        }
        className="min-w-0"
      >
        {warning}
        <ScrollableTabsList activeValue={domain} variant="line" className="w-fit" aria-label="Nhóm có thay đổi">
          {available.map((entry) => (
            <TabsTrigger key={entry.id} value={entry.id} className="gap-2">
              <AovNavIcon name={entry.id} className="size-4" />
              {entry.label}
              {!showAll && <span className="text-xs tabular-nums text-muted-foreground">{counts.get(entry.id)}</span>}
            </TabsTrigger>
          ))}
        </ScrollableTabsList>
        <TabsContent value="heroes">
          {params.get("show") === "all" ? (
            <HeroCatalog ruleset={rulesetId} locale={locale} overview={overview} filter={{ seasonId: "", variantId }} />
          ) : (
            <HeroPatchChangesTable variantId={variantId} overview={overview} locale={locale} />
          )}
        </TabsContent>
        {warehouseDomains
          .filter((kind) => available.some((entry) => entry.id === kind))
          .map((kind) => (
            <TabsContent key={kind} value={kind}>
              <WarehousePatchChanges kind={kind} rulesetId={rulesetId} variantId={variantId} locale={locale} />
            </TabsContent>
          ))}
      </Tabs>
    )
  }

  return (
    <section className="min-w-0 border-t" aria-label="Thay đổi trong patch">
      <div className="space-y-2 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="type-section-title">Thay đổi trong patch</h3>
          {canRecord && variant && (
            // One button instead of a row of them: the kind of note is picked from its menu.
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" size="sm">
                  <FilePlus2 aria-hidden /> Thêm ghi chú
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {noteDomainKeys
                  .filter(
                    (key) =>
                      key === "general" ||
                      key === "heroes" ||
                      (variant.status === "PUBLISHED" &&
                        capabilities.includes(`${changeDomain[key].toLowerCase()}:publish`)),
                  )
                  .map((key) => (
                    <Fragment key={key}>
                      {key === "general" && <DropdownMenuSeparator />}
                      <DropdownMenuItem onSelect={() => setRecording(key)}>
                        <PatchNoteIcon domain={key} /> {patchNoteDomains[key]}
                      </DropdownMenuItem>
                    </Fragment>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        <PatchSourceStrip variantId={variantId} canEdit={canRecord} />
      </div>
      {body}
      <PatchAdditionalNotes
        variantId={variantId}
        locale={locale}
        onEdit={canRecord ? () => setRecording("general") : undefined}
      />
      {canRecord && variant && (
        <RecordPatchNotesSheet
          key={`${variantId}:${locale}`}
          open={!!recording}
          onOpenChange={(open) => {
            if (!open) setRecording(null)
          }}
          initialDomain={recording ?? undefined}
          published={variant.status === "PUBLISHED"}
          onDomainSaved={(saved) => {
            if (saved !== "general")
              setParams(
                (current) => {
                  const next = new URLSearchParams(current)
                  next.set("domain", saved)
                  return next
                },
                { replace: true, preventScrollReset: true },
              )
          }}
          variantId={variantId}
          patchLabel={variant.patchCode}
          rulesetId={rulesetId}
          locale={locale}
          defaultSourceUrl={sourceUrl ?? ""}
          recordedHeroIds={recordedHeroIds}
        />
      )}
    </section>
  )
}
