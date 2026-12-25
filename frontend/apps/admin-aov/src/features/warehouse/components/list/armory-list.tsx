import { useEffect } from "react"
import { FilePenLine, LayoutGrid, Pencil } from "lucide-react"
import { Link, useSearchParams } from "react-router"
import { Button } from "@aov/ui/components/button"
import { changeKindLabel } from "@aov/ui/lib/change-kinds"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { warehouseText, type ArcanaContent, type SpellContent } from "@aov/ui/lib/warehouse-content"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { ListScopes } from "@/components/list-scopes"
import { SearchField } from "@/components/search-field"
import { HeroAsset } from "@/features/publishing/components/editing/hero-asset"
import { useListSteps } from "@/hooks/use-list-steps"
import type { Armory } from "../../api/use-armory"
import { hasFilters } from "../../model/armory-filter"
import { KIND_NAMES } from "../../model/armory-kinds"
import { ARMORY_SCOPES, type ArmoryGroup, type ArmoryRow, type ArmoryScope } from "../../model/armory-list"
import { armoryLink, BOARD, rowLink } from "../../model/armory-location"
import type { WarehouseMetadata } from "../../model/warehouse-types"
import { ArmoryFilters } from "./armory-filters"
import "./armory-list.css"

const SCOPES: Record<Exclude<ArmoryScope, "coming">, string> = {
  all: "Tất cả",
  patch: "Patch này",
  editing: "Đang sửa",
}

/** One catalog as the shop files it: small pictures where players know them by their look, named rows elsewhere. */
export function ArmoryList({
  armory,
  current,
  beside,
  onEditGroup,
}: {
  armory: Armory
  /** The entry being read, or the shop board. */
  current?: string
  /** What is opened stands next to the list, so moving along the list opens each entry in passing. */
  beside: boolean
  onEditGroup?: (group: WarehouseMetadata) => void
}) {
  const { kind, scope, groups, context, counts, coming } = armory
  const [params, setParams] = useSearchParams()
  const { list, step, linkOf } = useListSteps<HTMLDivElement>(beside && !!current)
  const listed = groups.some((group) => group.rows.some((row) => row.entry.id === current))
  // The open entry stays in sight, also when a link opened it or the list was narrowed around it.
  useEffect(() => {
    if (listed) linkOf(current)?.scrollIntoView?.({ block: "nearest" })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `linkOf` only reads the list as it stands.
  }, [current, listed])

  // Players tell items and enchantments apart by their pictures. Where the reason an entry is listed matters, rows say it.
  const tiles = scope === "all" && (kind === "items" || kind === "enchantments")
  const empty = context.q
    ? `Không có ${KIND_NAMES[kind]} nào khớp`
    : scope === "patch"
      ? `Patch này chưa đổi ${KIND_NAMES[kind]} nào`
      : scope === "coming"
        ? `Chưa ghi ${KIND_NAMES[kind]} nào cho bản tới`
        : scope === "editing"
          ? `Không có ${KIND_NAMES[kind]} nào đang sửa`
          : `Chưa có ${KIND_NAMES[kind]} nào`
  const hasComing = !!coming || scope === "coming"
  // The tab says which version the list is about, so what is open beside it follows.
  const show = (next: ArmoryScope) =>
    setParams(
      (now) =>
        armoryLink(now, {
          list: next === "all" ? "" : next,
          ...(next !== "editing" && { patch: next === "coming" ? (coming?.id ?? "") : "" }),
        }),
      { replace: true },
    )
  return (
    <>
      <div className="arm-lead">
        <div className="flex items-center gap-2">
          <SearchField
            className="flex-1"
            label={`Tìm ${KIND_NAMES[kind]}`}
            placeholder={`Tìm ${KIND_NAMES[kind]}`}
            shortcut
            value={context.search}
            onChange={context.setSearch}
            onKeyDown={(event) => event.key === "ArrowDown" && step(event)}
          />
          {hasFilters(kind) && <ArmoryFilters kind={kind} armory={armory} />}
        </div>
        <ListScopes
          label={`Nhóm ${KIND_NAMES[kind]}`}
          scopes={ARMORY_SCOPES.filter((key) => key !== "coming" || hasComing).map((key) => ({
            key,
            label: key === "coming" ? (coming?.tab ?? "Bản tới") : SCOPES[key],
            count: key === "all" || armory.pending ? undefined : counts[key],
            icon: key === "editing" && hasComing && <FilePenLine aria-hidden />,
          }))}
          value={scope}
          onChange={show}
        />
      </div>
      {armory.error ? (
        <ErrorState className="arm-state" error={armory.error} onRetry={armory.retry} />
      ) : armory.pending ? (
        <LoadingState className="arm-state" />
      ) : (
        !groups.length && <EmptyState className="arm-state">{empty}</EmptyState>
      )}
      <div ref={list} className="arm-groups" onKeyDown={step}>
        {kind === "items" && (scope === "all" || scope === "coming") && !context.q && !armory.pending && (
          <Link
            to={{
              search: armoryLink(params, {
                item: "",
                view: BOARD,
                patch: scope === "coming" ? (coming?.id ?? "") : "",
              }).toString(),
            }}
            replace={beside}
            state={{ fromList: !beside }}
            data-entry={BOARD}
            aria-current={current === BOARD ? "page" : undefined}
            className="arm-row"
          >
            <span className="arm-icon arm-icon-blank">
              <LayoutGrid aria-hidden />
            </span>
            <span className="type-label">Bảng cửa hàng</span>
          </Link>
        )}
        {groups.map((group) => (
          <section key={group.key} aria-label={group.label || undefined}>
            {group.label && <GroupHead group={group} onEdit={onEditGroup} />}
            <ul className={tiles ? "arm-tiles" : "arm-rows"}>
              {group.rows.map((row) => (
                <li key={row.entry.id}>
                  <Link
                    to={{ search: rowLink(params, row, armory).toString() }}
                    replace={beside}
                    state={{ fromList: !beside }}
                    data-entry={row.entry.id}
                    aria-current={row.entry.id === current ? "page" : undefined}
                    className={tiles ? "arm-tile" : "arm-row"}
                    data-removed={row.removed || undefined}
                  >
                    <span className="arm-icon" data-round={kind !== "items" || undefined}>
                      <HeroAsset id={row.entry.content.iconAssetId} frameAspectRatio={1} className="arm-picture" />
                      {tiles && <Mark row={row} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={tiles ? "arm-tile-name" : "type-label block truncate"}>{row.name}</span>
                      {!tiles && (
                        <span className="type-meta arm-note" data-lines={scope === "coming" ? 2 : 1}>
                          {note(row, armory)}
                        </span>
                      )}
                    </span>
                    {!tiles && <Mark row={row} />}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}

function GroupHead({
  group: { label, metadata, rows },
  onEdit,
}: {
  group: ArmoryGroup
  onEdit?: (group: WarehouseMetadata) => void
}) {
  return (
    <header className="arm-group">
      {metadata?.iconAssetId && (
        <HeroAsset id={metadata.iconAssetId} frameAspectRatio={1} className="size-5 rounded-sm" />
      )}
      <h2 className="type-label min-w-0 truncate">{label}</h2>
      <span className="type-meta tabular-nums">{rows.length}</span>
      {metadata && onEdit && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="ml-auto text-muted-foreground"
          aria-label={`Sửa nhóm ${label}`}
          title={`Sửa nhóm ${label}`}
          onClick={() => onEdit(metadata)}
        >
          <Pencil />
        </Button>
      )}
    </header>
  )
}

/** The line under a name says why the entry is in the group being read, else what sets it apart from its neighbours. */
function note({ entry, ahead, changed, coming, unsaved }: ArmoryRow, { kind, scope, locale, coming: patch }: Armory) {
  if (scope === "patch") return changed.map((name) => changeKindLabel(name, "vi-VN")).join(", ")
  if (scope === "coming") return coming?.summary ?? "Chưa ghi tóm tắt"
  if (scope === "editing") {
    const missing = entry.missingFields?.length
    const state = unsaved ? "Chưa lưu" : missing ? `Còn thiếu ${missing} mục` : "Sẵn sàng xuất bản"
    return ahead && patch ? `${state}, ${patch.noun}` : state
  }
  if (kind === "arcana") {
    const { stats, translations } = entry.content as ArcanaContent
    const labels = warehouseText(translations, locale)?.statLabels
    return stats
      .map((stat) => `${labels?.[stat.key] || stat.key} ${formatGameNumber(stat.value)}${stat.unit ?? ""}`)
      .join(", ")
  }
  const { cooldownSeconds } = entry.content as SpellContent
  return cooldownSeconds == null ? "" : `Hồi chiêu ${formatGameNumber(cooldownSeconds)} giây`
}

function Mark({ row }: { row: ArmoryRow }) {
  if (row.unsaved) return <span role="img" aria-label="Chưa lưu" title="Chưa lưu" className="arm-unsaved" />
  // A draft of the other version is what the entry waits on too.
  if (row.entry.revision.state !== "DRAFT" && !row.locked) return null
  return (
    <FilePenLine role="img" aria-label="Có bản nháp" className="arm-draft">
      <title>Có bản nháp</title>
    </FilePenLine>
  )
}
