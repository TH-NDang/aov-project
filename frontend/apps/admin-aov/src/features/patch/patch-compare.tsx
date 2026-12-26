import { useMemo, useState } from "react"
import { ChevronRight, RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { LocalTime } from "@aov/ui/components/local-time"
import { warehouseName, type WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import type { Variant } from "@/features/publishing/api/publication-overview"
import { HeroAsset } from "@/features/publishing/components/editing/hero-asset"
import { useCatalogVersions } from "@/features/warehouse/api/use-catalog-versions"
import { CatalogChangeBadges, useCatalogChanges } from "@/features/warehouse/components/history/catalog-changes"
import { TextEdits } from "@/features/warehouse/components/history/warehouse-draft-changes"
import { armoryRows, groupArmory, isOnlyComing, type ArmoryRow } from "@/features/warehouse/model/armory-list"
import { figureChanges, wordChanges } from "@/features/warehouse/model/version-figures"
import { useOfficialReading, type LeakedEntry } from "./use-official-reading"
import { PATCH_DOMAINS, usePatchCounts, WAREHOUSE_DOMAINS } from "./use-patch-counts"
import "./patch-compare.css"

const HOUR: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" }

/**
 * A patch on the test server beside the version in play (ADR-091): first whether the Wiki serves anything recorded for
 * the test as official, then what each entry reads in both. An edit to the test moves its column and leaves the other.
 */
export function PatchCompare({ variant, locale }: { variant: Variant; locale: string }) {
  const counts = usePatchCounts(variant, locale)
  const kinds = WAREHOUSE_DOMAINS.filter((kind) => counts[kind] !== 0)
  const [picked, setPicked] = useState<WarehouseKind>()
  const kind = picked && kinds.includes(picked as never) ? picked : kinds[0]
  return (
    <div className="pcm">
      <Verdict variantId={variant.id} locale={locale} />
      {kinds.length > 1 && (
        <FilterTabs label="So phần nào" className="pcm-kinds border-b-0 p-0">
          {kinds.map((key) => (
            <FilterTab key={key} active={key === kind} count={counts[key]} onClick={() => setPicked(key)}>
              {PATCH_DOMAINS.find((domain) => domain.key === key)!.title}
            </FilterTab>
          ))}
        </FilterTabs>
      )}
      {kind ? (
        <Versions key={kind} kind={kind} variant={variant} locale={locale} />
      ) : (
        <EmptyState>Bản này chưa ghi trang bị, phù hiệu, ngọc hay phụ trợ nào.</EmptyState>
      )}
      {!!counts.heroes && (
        <p className="type-meta">
          {counts.heroes} tướng của bản này chỉ ghi thay đổi bằng lời, bộ chiêu trên bản chính giữ nguyên.
        </p>
      )}
    </div>
  )
}

const entryLink = ({ kind, id }: Pick<LeakedEntry, "kind" | "id">) =>
  kind === "heroes" ? `/hero/${id}` : `/${kind}?item=${id}`

/** Whether the lists a visitor gets hold anything of the test. */
function Verdict({ variantId, locale }: { variantId: string; locale: string }) {
  const reading = useOfficialReading(variantId, locale)
  if (reading.isPending) return <LoadingState>Đang đọc bản chính trên Wiki…</LoadingState>
  if (reading.isLoadingError) return <ErrorState error={reading.error} onRetry={() => void reading.refetch()} />
  const { checked, leaked } = reading.data
  const Mark = leaked.length ? ShieldAlert : ShieldCheck
  return (
    <section className="pcm-verdict" data-leaked={leaked.length > 0 || undefined} aria-label="Bản chính trên Wiki">
      <Mark aria-hidden />
      <div className="grid min-w-0 gap-0.5" role="status">
        <p className="type-label">
          {leaked.length
            ? `${leaked.length} mục của bản chính đang lấy số thử nghiệm`
            : "Bản chính không lấy số thử nghiệm nào"}
        </p>
        <p className="type-meta">
          Đọc {checked} mục trên Wiki lúc <LocalTime value={reading.dataUpdatedAt} format={HOUR} />
        </p>
        {leaked.length > 0 && (
          <ul className="pcm-leaked type-body">
            {leaked.map((entry) => (
              <li key={`${entry.kind}:${entry.id}`}>
                <Link to={entryLink(entry)}>{entry.name}</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={reading.isFetching}
        onClick={() => void reading.refetch()}
      >
        <RefreshCw aria-hidden /> {reading.isFetching ? "Đang đọc…" : "Đọc lại"}
      </Button>
    </section>
  )
}

const NO_EDITS = new Map<string, never>()

/** The entries of one catalog the patch touches, by what it does to them. */
function Versions({ kind, variant, locale }: { kind: WarehouseKind; variant: Variant; locale: string }) {
  const catalog = useCatalogVersions(kind, variant.rulesetId, locale)
  const changes = useCatalogChanges(kind, variant.rulesetId, locale)
  const { data: entries, order } = catalog
  const groups = useMemo(() => {
    if (!entries || !order || !changes.data) return []
    const own = changes.data.filter((change) => change.patchVariantId === variant.id)
    const { coming } = armoryRows({ kind, entries, changes: own, order, edits: NO_EDITS, locale })
    const touched = coming.filter(
      (row) => row.coming?.kinds.length || row.entry.revision.effectiveFromPatchVariantId === variant.id,
    )
    return groupArmory(kind, touched, { scope: "coming", metadata: [], locale })
  }, [kind, entries, order, changes.data, variant.id, locale])
  const names = useMemo(
    () =>
      new Map(
        entries?.flatMap(({ live, coming }) => [live, coming]).map((e) => [e?.id, e && warehouseName(e, locale)]),
      ),
    [entries, locale],
  )
  const failed = [catalog, changes].find((read) => read.isLoadingError)
  if (failed) return <ErrorState error={failed.error} onRetry={() => void failed.refetch()} />
  if (catalog.isPending || changes.isPending) return <LoadingState />
  return (
    <table className="pcm-table">
      <thead>
        <tr className="type-meta">
          <th scope="col">
            <span className="sr-only">Số liệu</span>
          </th>
          <th scope="col">Bản chính</th>
          <th scope="col">Thử nghiệm</th>
        </tr>
      </thead>
      {groups.flatMap((group) =>
        group.rows.map((row) => (
          <Entry
            key={row.entry.id}
            kind={kind}
            row={row}
            variantId={variant.id}
            locale={locale}
            nameOf={(id) => names.get(id) ?? "Món chưa rõ"}
          />
        )),
      )}
    </table>
  )
}

function Entry({
  kind,
  row,
  variantId,
  locale,
  nameOf,
}: {
  kind: WarehouseKind
  row: ArmoryRow
  variantId: string
  locale: string
  nameOf: (itemId: string) => string
}) {
  const coming = row.entry.content
  const live = isOnlyComing(row) ? undefined : (row.other ?? row.entry).content
  const figures = row.removed ? [] : figureChanges(kind, live, coming, nameOf)
  const words = live && !row.removed ? wordChanges(kind, live, coming, locale) : []
  return (
    <tbody>
      <tr>
        <th scope="rowgroup" colSpan={3}>
          <span className="pcm-entry">
            <HeroAsset id={coming.iconAssetId} alt="" frameAspectRatio={1} className="size-8 rounded-md" />
            <Link to={`/${kind}?item=${row.entry.id}&patch=${variantId}`} className="type-label">
              {row.name}
            </Link>
            <CatalogChangeBadges kinds={row.coming?.kinds ?? []} />
          </span>
        </th>
      </tr>
      {row.removed && <Figure label="Trong game" live="Có" coming="Đã gỡ" />}
      {figures.map((figure) => (
        <Figure key={figure.label} {...figure} />
      ))}
      {words.length > 0 && (
        <tr>
          <td colSpan={3}>
            <details className="pcm-words">
              <summary className="type-meta">
                <ChevronRight aria-hidden /> {words.map((field) => field.label).join(", ")} viết khác
              </summary>
              {words.map((field) => (
                <TextEdits key={field.label} field={field} />
              ))}
            </details>
          </td>
        </tr>
      )}
      {!row.removed && !figures.length && !words.length && (
        <tr>
          <td colSpan={3} className="type-meta">
            Hai bản giống nhau{row.coming?.summary ? `. Đã ghi: ${row.coming.summary}` : ""}
          </td>
        </tr>
      )}
    </tbody>
  )
}

function Figure({ label, live, coming }: { label: string; live: string | null; coming: string | null }) {
  return (
    <tr className="type-body">
      <th scope="row">{label}</th>
      <td>{live ?? <None />}</td>
      <td>{coming ?? <None />}</td>
    </tr>
  )
}

const None = () => (
  <span className="text-muted-foreground">
    <span aria-hidden>—</span>
    <span className="sr-only">Không có</span>
  </span>
)
