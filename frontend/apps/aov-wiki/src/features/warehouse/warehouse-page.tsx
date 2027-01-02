import { SECTION_NAMES } from "../../lib/wiki-sections"
import { PatchChangesRow, type ChangedSubject } from "../../components/patch-changes-row"
import { useChangedTestBuilds, usePublishedChanges, warehouseChangeDomain } from "../../lib/wiki-patch-changes"
import { changedSubjects } from "../../lib/published-change-subjects"
import { ChangeTally } from "../../components/change-tag"
import { PublishedWarehouseView } from "./warehouse-view"
import { WarehouseHeading } from "./warehouse-heading"
import { useEffect, useLayoutEffect, useMemo, useRef } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CatalogBadgeKind } from "@aov/ui/lib/warehouse-content"
import { warehouseCatalogQuery, warehouseGroupsQuery, warehouseRemovedQuery } from "../../lib/warehouse-api"
import { RemovedEntries } from "./warehouse-removed"
import { WarehouseCatalog } from "./warehouse-catalogs"
import { ArcanaColors, ArcanaStatFilter, WarehouseControls } from "./warehouse-controls"
import { WarehouseDetail } from "./warehouse-detail"
import { ItemDetailWaiting, WarehouseSkeleton } from "./warehouse-loading"
import { ArcanaChangesSwitch } from "./arcana-changes-switch"
import { lowerTierChanges } from "./arcana-change-model"
import { useItemCatalog, warehouseReadingOrder, type WarehouseItem } from "./use-item-catalog"
import {
  warehouseImage,
  warehouseName,
  warehouseKind,
  type PublishedWarehouseRecord,
  type WarehouseEntry,
  type WarehouseGroup,
  type WarehouseKind,
} from "../../lib/warehouse-types"
import "./warehouse-page.css"
import { useWikiContext, useWikiText, wikiText, type WikiPatch } from "../../context/wiki-context"
import { VersionHead } from "../../components/version-head"
import { WikiVersionPicker } from "../../components/wiki-version-picker"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { notFoundMeta, warehouseEntryMeta } from "../../lib/seo/page-meta"
import { usePageHead } from "../../lib/seo/use-page-head"
import { shelvedByUpdate } from "../../lib/patch-shop"
import { testNotesPlace } from "../../lib/test-build"
import { useVersionHolding } from "../../lib/use-version-holding"
import { warehousePath } from "../../lib/wiki-catalog"

/** The catalog until it loads; one array, so the lists made from it are not worked out again on every render. */
const NO_ENTRIES: PublishedWarehouseRecord[] = []
const NO_GROUPS: WarehouseGroup[] = []
/** The entry of the catalog that is open, in whichever catalog is on screen. */
const OPEN_ENTRY =
  '.shop-item-select[aria-pressed="true"], :is(.wiki-arcana-row, .wiki-enchantment-node, .wiki-spell-card)[aria-current="true"]'

/**
 * What one version did in a section, counted by kind: "Buff 2 · Nerf 1". It renders only while the version menu is
 * open, so a version's changes are read when a reader looks for them, not with the page.
 */
function VersionTally({ kind, variantId }: { kind: WarehouseKind; variantId: string }) {
  const { patches } = usePublishedChanges(warehouseChangeDomain[kind], { variantId })
  const counts = new Map<string, number>()
  for (const subject of changedSubjects(patches.flatMap(({ rows }) => rows)).values())
    counts.set(subject.kind, (counts.get(subject.kind) ?? 0) + 1)
  return <ChangeTally kinds={counts} />
}

export default function WarehousePage() {
  const scope = useWikiContext()
  const text = useWikiText()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const wide = usePageLayout() === "wide"
  const { tab, entryCode } = useParams()
  const kind = warehouseKind(tab ?? null)
  const changes = usePublishedChanges(warehouseChangeDomain[kind])
  const tests = useChangedTestBuilds(warehouseChangeDomain[kind])
  const sectionName = wikiText(scope.locale, ...SECTION_NAMES[kind])
  const group = params.get("group") ?? ""
  const selectedId = entryCode ?? null
  const trigger = useRef<HTMLElement | null>(null)
  const main = useRef<HTMLDivElement>(null)
  // Where an entry stood on screen before the panel beside the catalog came or went.
  const held = useRef<{ element: HTMLElement; top: number } | null>(null)
  const catalog = useQuery(warehouseCatalogQuery(kind, scope))
  const metadata = useQuery(warehouseGroupsQuery(kind, scope.locale))
  const groups = metadata.data ?? NO_GROUPS
  // A patch on the test server records only the places it changes, so its board is drawn from today's shop.
  const onTest = kind === "items" && !!scope.shownPatch?.onTest
  const today = useQuery({
    ...warehouseCatalogQuery(kind, { ...scope, seasonId: null, patchVariantId: null }),
    // The browser keeps one copy of each armory: the version the reader picked, not this one.
    meta: undefined,
    enabled: onTest,
  })
  // The item board is drawn per shop group, so the items wait for the groups too and cannot be shown without them.
  const shop = kind === "items" ? metadata : null
  const reading = catalog.isPending || (onTest && today.isPending) || !!shop?.isPending
  const failed = [catalog, shop].filter((query) => query?.isError && !query.data)
  // Each card carries what the version being read did to it, so the list itself shows what changed.
  const changeMarks = [...changes.subjects.values()].map((subject) => `${subject.id}=${subject.kind}`).join()
  const entries = useMemo(() => {
    const read = catalog.data ?? NO_ENTRIES
    const listed =
      !onTest || !today.data || !groups.length
        ? read
        : shelvedByUpdate(
            read.filter((entry) => entry.kind === "items"),
            today.data.filter((entry) => entry.kind === "items"),
            groups.map((entry) => entry.code),
          )
    if (!changeMarks) return listed
    const marks = new Map(changeMarks.split(",").map((mark) => mark.split("=") as [string, string]))
    return listed.map((entry) => {
      const kind = marks.get(entry.id)
      return kind ? { ...entry, changeKinds: [kind as CatalogBadgeKind] } : entry
    })
  }, [catalog.data, groups, onTest, today.data, changeMarks])
  // What the game has removed keeps its page; it is read beside the catalog and never holds the catalog up.
  const removedQuery = useQuery(warehouseRemovedQuery(kind, scope))
  const removedData = removedQuery.data ?? NO_ENTRIES
  const removedSettled = removedQuery.fetchStatus === "idle"
  const removed = useMemo(() => {
    const listed = new Set(entries.map((entry) => entry.id))
    return removedData.filter((entry) => !listed.has(entry.id))
  }, [entries, removedData])
  const known = useMemo(() => (removed.length ? [...entries, ...removed] : entries), [entries, removed])

  const selectedEntry = known.find((entry) => entry.id === selectedId || entry.code === selectedId)
  // A link to what this version does not have opens at one that does.
  const missing = selectedId && catalog.isSuccess && removedSettled && !selectedEntry ? selectedId : ""
  const seeking = useVersionHolding(missing, async (client, version) => {
    const names = (entry: PublishedWarehouseRecord) => entry.id === missing || entry.code === missing
    // The browser keeps the copy of the version on the page, not of the ones looked through.
    const listed = await client.fetchQuery({ ...warehouseCatalogQuery(kind, version), meta: undefined })
    if (listed.some(names)) return true
    return !version.patchVariantId && (await client.fetchQuery(warehouseRemovedQuery(kind, version))).some(names)
  })
  const selectedCode = selectedEntry?.code

  // Rich text and patch notes link entries by id, but the page for sharing and indexing is the one named by code.
  useEffect(() => {
    if (selectedCode && selectedId !== selectedCode)
      void navigate({ pathname: warehousePath(kind, selectedCode), search: window.location.search }, { replace: true })
  }, [kind, navigate, selectedCode, selectedId])

  usePageHead(
    selectedEntry
      ? // Numbers still on the test server are not the ones a search should find.
        { ...warehouseEntryMeta(kind, selectedEntry, scope.locale), noindex: scope.shownPatch?.onTest }
      : missing && !seeking
        ? notFoundMeta(scope.locale, warehousePath(kind, missing), kind)
        : null,
  )
  const items = useMemo(() => entries.filter((entry): entry is WarehouseItem => entry.kind === "items"), [entries])
  const itemView = useItemCatalog({
    items,
    groups,
    group,
    selected: selectedEntry?.kind === "items" ? selectedEntry : undefined,
    locale: scope.locale,
  })
  const order: PublishedWarehouseRecord[] =
    kind === "items" ? itemView.order : warehouseReadingOrder(kind, entries, group, groups, params, scope.locale)

  // Items are read one after another, so on a wide screen the detail stands beside the board from the start, open on a
  // finished item: choosing one never moves the board.
  const beside = wide && kind === "items"
  const readId = selectedId ?? (beside ? (itemView.first?.id ?? null) : null)

  /** Remembers where an entry of the catalog stands, so it can be put back there once the layout has changed. */
  function hold(element: HTMLElement | null | undefined) {
    held.current = wide && element ? { element, top: element.getBoundingClientRect().top } : null
  }

  // The catalog gives room to the panel when an entry opens and takes it back when the panel closes. Everything in
  // it moves, so the page scrolls by as much as the entry in hand moved and the reader keeps their place.
  useLayoutEffect(() => {
    const place = held.current
    held.current = null
    if (!place) return
    const settle = () => {
      if (!place.element.isConnected) return
      const moved = place.element.getBoundingClientRect().top - place.top
      if (Math.abs(moved) >= 1) window.scrollBy({ top: moved, behavior: "instant" })
    }
    settle()
    // Cards that refit their text to the new width change height a moment later.
    const frame = requestAnimationFrame(settle)
    return () => cancelAnimationFrame(frame)
  }, [selectedId, wide])

  // Stepping from the panel can land on an entry that is out of view; the catalog follows it.
  const selectedKey = selectedEntry?.id
  const stepped = useRef(false)
  useEffect(() => {
    if (!stepped.current) return
    stepped.current = false
    const card = main.current?.querySelector<HTMLElement>(OPEN_ENTRY)
    if (!card) return
    const { top, bottom } = card.getBoundingClientRect()
    if (top < 72 || bottom > window.innerHeight - 16) card.scrollIntoView({ block: "center" })
  }, [selectedKey])

  function select(entry: WarehouseEntry, button?: HTMLElement) {
    if (button) trigger.current = button
    // A press inside the catalog keeps that entry in place; a step from the panel brings the next one into view.
    if (button && main.current?.contains(button)) hold(button)
    else stepped.current = wide && !!selectedId
    const positions = entry.content.shopPositions ?? []
    const board = itemView.category
    const next = new URLSearchParams(params)
    // Keep the board on a category that shows the item, so its recipe lines stay visible.
    if (kind === "items") {
      const onBoard = positions.some((position) => position.categoryCode === board)
      const home = onBoard ? board : (entry.content.categoryCode ?? positions[0]?.categoryCode)
      if (home) next.set("group", home)
    }
    void navigate(
      { pathname: warehousePath(kind, entry.code), search: `?${next}` },
      // Going from one entry to the next should not fill the back button; opening the sheet still can be undone by it.
      { replace: wide || !!selectedId },
    )
  }

  function clearSelection() {
    // The entry being closed takes focus back, also when it was opened from a link or reached by stepping.
    const open = main.current?.querySelector<HTMLElement>(OPEN_ENTRY)
    if (open) trigger.current = open
    hold(open)
    // An item opened from a link chose the board; the board stays on it once the item closes.
    const next = new URLSearchParams(params)
    if (kind === "items" && itemView.category) next.set("group", itemView.category)
    void navigate({ pathname: warehousePath(kind), search: `?${next}` }, { replace: true })
  }

  /** Changes filters kept in the address. A new filter closes the open entry, which lives in the path. */
  function changeFilters(filters: Record<string, string | null>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(filters)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    void navigate({ pathname: warehousePath(kind), search: `?${next}` }, { replace: true })
  }

  const changed = entries.filter((entry) => changes.subjects.has(entry.id))
  const subjects = new Map<string, ChangedSubject>(
    changed.map((entry) => [
      entry.id,
      {
        id: entry.id,
        name: warehouseName(entry, scope.locale),
        kind: changes.subjects.get(entry.id)?.kind,
        image: warehouseImage(entry),
        open: (button) => select(entry, button),
      },
    ]),
  )
  // What a patch on the test server takes out of the shop has no entry at that patch, so it opens in the patch's notes.
  const rows = new Map(
    changes.patches.flatMap((patch) => patch.rows.map((row) => [row.subject?.id, row.subject] as const)),
  )
  for (const { id, name, kind } of changes.subjects.values()) {
    if (!name || subjects.has(id) || entries.some((e) => e.id === id)) continue
    const subject = onTest ? rows.get(id) : undefined
    subjects.set(id, {
      id,
      name,
      kind,
      image: subject?.icon?.currentVersion?.url,
      href: subject && scope.href(testNotesPlace("item", subject.code, scope.shownPatch?.code ?? "")),
    })
  }

  // An arcana changes in every tier at once; the row counts the tier builds use, the folded lower tiers count theirs.
  const lowerChanges =
    kind === "arcana"
      ? lowerTierChanges(
          entries.flatMap((entry) =>
            entry.kind === "arcana"
              ? [{ id: entry.id, tier: entry.content.tier, changed: changes.subjects.has(entry.id) }]
              : [],
          ),
        )
      : undefined
  const listedChanges = [...subjects.values()].filter((subject) => !lowerChanges?.has(subject.id))

  const versions = {
    changedVariants: changes.changedVariants,
    testBuilds: tests.map((test) => test.variant),
    optionDetail: (patch: WikiPatch) => <VersionTally kind={kind} variantId={patch.id} />,
  }
  const scoped = !!(scope.seasonId || scope.patchVariantId) && !scope.includeUnscoped

  return (
    <PublishedWarehouseView entries={entries} groups={groups} kind={kind}>
      <div className={`wiki-warehouse-page wiki-warehouse-${kind}`}>
        {wide ? (
          <WarehouseHeading
            title={sectionName}
            entryOpen={!!selectedEntry}
            count={reading ? undefined : entries.length}
            version={<WikiVersionPicker {...versions} appearance="pill" />}
            tools={kind === "arcana" && <ArcanaColors group={group} params={params} onFilters={changeFilters} />}
            filter={
              kind === "arcana" && (
                <ArcanaStatFilter entries={entries} group={group} params={params} onFilters={changeFilters} />
              )
            }
          />
        ) : (
          <VersionHead {...versions} />
        )}
        {/* The version leads, what it changed follows, then the filters right above the list they narrow. */}
        <PatchChangesRow
          entries={listedChanges}
          pending={changes.pending && !!scope.shownPatch && !!changes.changedVariants?.has(scope.shownPatch.id)}
          failed={changes.failed}
          retry={changes.retry}
        >
          {/* The arcana board marks its changed rows itself, so the row only narrows the board to them. */}
          {kind === "arcana" && <ArcanaChangesSwitch params={params} onFilters={changeFilters} />}
        </PatchChangesRow>
        <WarehouseControls
          kind={kind}
          entries={entries}
          groups={groups}
          group={group}
          params={params}
          onFilters={changeFilters}
          itemView={itemView}
          loading={reading || metadata.isPending}
        />
        {metadata.isError && !shop && (
          <div className="wiki-warehouse-notice" role="status">
            {text("Chưa tải được bộ lọc nhóm.", "Group filters could not be loaded.")}
            <button type="button" onClick={() => void metadata.refetch()}>
              {wikiText(scope.locale, "Thử lại", "Retry")}
            </button>
          </div>
        )}
        {catalog.isError && catalog.data && (
          <div className="wiki-warehouse-notice" role="status">
            {text(
              "Chưa kết nối lại được. Đang hiển thị dữ liệu đã tải.",
              "Showing cached data while the connection is unavailable.",
            )}
            <button type="button" onClick={() => void catalog.refetch()}>
              {wikiText(scope.locale, "Thử lại", "Retry")}
            </button>
          </div>
        )}
        <div className="wiki-warehouse-body" data-detail={(wide && readId) || (beside && reading) ? kind : undefined}>
          <div ref={main} className="wiki-warehouse-main">
            {reading ? (
              <WarehouseSkeleton kind={kind} />
            ) : failed.length ? (
              <div className="wiki-warehouse-empty wiki-mascot-state" role="status">
                <h2>{text("Chưa tải được dữ liệu", "Data could not be loaded")}</h2>
                <p>{text("Kiểm tra kết nối rồi thử lại.", "Check your connection and try again.")}</p>
                <button
                  type="button"
                  onClick={() => failed.forEach((query) => void query?.refetch())}
                  disabled={failed.some((query) => query?.isFetching)}
                >
                  {wikiText(scope.locale, "Thử lại", "Retry")}
                </button>
              </div>
            ) : !entries.length ? (
              <div className="wiki-warehouse-empty wiki-mascot-state" role="status">
                <h2>{text("Chưa có dữ liệu công khai tại mốc này", "No verified public data for this scope")}</h2>
                <p>
                  {scoped
                    ? text(
                        "Có thể bật kèm dữ liệu nền chưa rõ mốc để tham khảo.",
                        "You can include undated baselines for reference.",
                      )
                    : text(
                        "Các mục sẽ xuất hiện sau khi được biên tập và xuất bản.",
                        "Entries appear after editorial publication.",
                      )}
                </p>
                {scoped && (
                  <button
                    type="button"
                    onClick={() =>
                      scope.setScope({
                        seasonId: scope.seasonId,
                        patchVariantId: scope.patchVariantId,
                        includeUnscoped: true,
                      })
                    }
                  >
                    {text("Xem thêm dữ liệu chưa rõ patch", "Include undated entries")}
                  </button>
                )}
              </div>
            ) : (
              <WarehouseCatalog
                key={kind}
                kind={kind}
                entries={kind === "spells" ? known : entries}
                groups={groups}
                group={group}
                params={params}
                selectedId={selectedEntry?.id ?? readId}
                onGroupChange={(value) => changeFilters({ group: value || null })}
                onFilters={changeFilters}
                onSelect={select}
                onClear={beside ? undefined : clearSelection}
                itemView={itemView}
              />
            )}
            {kind !== "spells" && !catalog.isPending && (
              <RemovedEntries
                key={`removed-${kind}`}
                kind={kind}
                entries={removed}
                selectedId={selectedEntry?.id ?? selectedId}
                onSelect={select}
              />
            )}
          </div>
          {beside && reading && <ItemDetailWaiting />}
          <WarehouseDetail
            selectedId={beside && reading ? null : readId}
            named={!!selectedId}
            entries={known}
            order={order}
            kind={kind}
            groups={groups}
            loading={reading || !removedSettled || seeking}
            inline={wide}
            onClose={beside ? undefined : clearSelection}
            onSelect={select}
            returnFocus={trigger}
          />
        </div>
      </div>
    </PublishedWarehouseView>
  )
}
