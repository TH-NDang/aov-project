import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Dialog, DialogContent, DialogTitle } from "@aov/ui/components/public-overlay"
import { LocalTime } from "@aov/ui/components/local-time"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { RANKING_CAPTURE_DAY } from "@aov/ui/lib/hero-ranking"
import { marketName } from "@aov/ui/lib/locale-text"
import { useId, useRef, useState } from "react"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { CatalogHeading } from "../../layout/catalog-heading"
import { patchDayLabel } from "../../lib/patch-day-label"
import { HERO_ROLES, type HeroRole } from "../../lib/hero-classifications"
import { BOARD_DAYS, daysOnPatch, mixesVersions, sortRankingRows, type RankingRow } from "../../lib/ranking-series"
import { SECTION_NAMES } from "../../lib/wiki-sections"
import { useHeroLinks } from "../../lib/use-hero-links"
import { ComparePicker } from "./compare-picker"
import { MetaMap } from "./meta-map"
import { RankedAgreement } from "./ranked-agreement"
import { RankedBlendPanel } from "./ranked-blend-panel"
import { PatchedHeroes } from "./patched-heroes"
import { RankedFace, RankedKinds, RankedTier } from "./ranked-hero"
import { RankedFilterBar, RankedToolbar } from "./ranked-filters"
import { RankedHeroPanel } from "./ranked-hero-panel"
import { RANKED_VIEWS, readSort, writeSort, type RankedView } from "./ranked-list"
import { RankedMarkets } from "./ranked-markets"
import { RankedMovers } from "./ranked-movers"
import { RankedRows } from "./ranked-rows"
import { ViewSwitch } from "../../components/view-switch"
import { RankedTable } from "./ranked-table"
import { ALL_MARKETS, useRanked } from "./use-ranked"
import "./ranked-page.css"

/**
 * The game's ranked board from Elite up (ADR-068): what a patch did to every hero's figures. The page reads from the
 * choice of the patch to what the patch changed, then to what moved most, then to the whole list. All regions together
 * tell where they agree and where they do not instead. Everything chosen is in the address, so a view can be shared.
 */
export function RankedPage() {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const ranked = useRanked()
  const links = useHeroLinks()
  const list = useRef<HTMLElement>(null)
  const titleId = useId()
  const [opened, setOpened] = useState<string | null>(null)
  const { params, set, series, comparison, comparisons, kinds, rows, region, markets, blend } = ranked
  const title = text(...SECTION_NAMES.ranked!)

  if (ranked.pending)
    return (
      <div className="wiki-ranked" role="status">
        <CatalogHeading title={title} />
        <span className="sr-only">{text("Đang tải…", "Loading…")}</span>
        <span className="wiki-skeleton wiki-ranked-waiting" />
        <span className="wiki-skeleton wiki-ranked-waiting" />
      </div>
    )
  const regions = markets.length > 1 && (
    <ViewSwitch
      label={text("Khu vực", "Region")}
      options={[
        ...markets.map((market) => ({ value: market.regionCode, label: marketName(market.regionCode, locale) })),
        { value: ALL_MARKETS, label: text("Tất cả", "All") },
      ]}
      value={region}
      onChange={(value) => set({ board: value, vs: null })}
    />
  )
  const latest = series?.snapshots[comparison?.after ?? series.snapshots.length - 1]
  if (!series || !latest || (region === ALL_MARKETS && !blend))
    return (
      <div className="wiki-ranked">
        <CatalogHeading title={title} tools={regions} />
        {compact && regions}
        <div className="wiki-ranked-state wiki-mascot-state" role="status">
          <h2>
            {ranked.failed
              ? text("Chưa tải được số liệu đấu hạng", "Could not load the ranked figures")
              : text("Chưa có số liệu đấu hạng", "No ranked figures yet")}
          </h2>
          {ranked.failed ? (
            <button type="button" onClick={ranked.retry}>
              {text("Thử lại", "Retry")}
            </button>
          ) : (
            <p>
              {region === ALL_MARKETS
                ? text(
                    "Các khu vực chưa có số liệu của cùng một phiên bản.",
                    "The regions have no figures of the same version yet.",
                  )
                : text(
                    "Số liệu sẽ hiện ở đây khi có lần cập nhật đầu tiên.",
                    "They will show here after the first update.",
                  )}
            </p>
          )}
        </div>
      </div>
    )

  const views = RANKED_VIEWS.filter((view) => view !== "markets" || blend)
  const view: RankedView = views.find((entry) => entry === params.get("view")) ?? "rates"
  const { sort, ascending } = readSort(params.get("sort"), view)
  const byChange = !!comparison && sort !== "tier" && params.get("by") === "change"
  const roles = (params.get("role")?.split(",") ?? []).filter((value): value is HeroRole =>
    HERO_ROLES.some((role) => role.value === value),
  )
  const changedOnly = params.get("changed") === "1" && kinds.size > 0
  const shown = sortRankingRows(rows, sort, ascending, byChange).filter(
    (row) => (!roles.length || roles.includes(row.role as HeroRole)) && (!changedOnly || kinds.has(row.heroId)),
  )
  const hero = opened ? rows.find((row) => row.heroId === opened) : undefined
  const open = (row: RankingRow) => setOpened(row.heroId)
  const before = comparison && series.snapshots[comparison.before]
  const days = comparison && daysOnPatch(comparison, series.snapshots)

  const picker = comparison && (
    <ComparePicker
      comparisons={comparisons}
      comparison={comparison}
      snapshots={series.snapshots}
      titled={compact}
      onChoose={(key) => set({ vs: key === comparisons[0]!.key ? null : key })}
    />
  )
  const filters = {
    roles,
    changedOnly,
    view,
    sort,
    byChange,
    views,
    rows,
    kinds,
    compared: !!comparison,
    found: shown.length,
    onRole: (role: HeroRole) => {
      const next = roles.includes(role) ? roles.filter((value) => value !== role) : [...roles, role]
      set({ role: next.join(",") })
    },
    onChangedOnly: () => set({ changed: changedOnly ? null : "1" }),
    onView: (value: RankedView) => set({ view: value === "rates" ? null : value, sort: null, by: null }),
    onSort: (key: typeof sort, change: boolean) =>
      set({ sort: writeSort(key, false, view), by: change ? "change" : null }),
    onClear: () => set({ role: null, changed: null }),
  }
  const day = (value: typeof latest) => (
    <LocalTime
      value={value.capturedAt}
      sourceTimeZone={value.sourceTimeZone}
      format={RANKING_CAPTURE_DAY}
      locale={locale}
    />
  )

  return (
    <div className="wiki-ranked">
      <div className="wiki-ranked-top">
        <CatalogHeading title={title} tools={regions} action={picker} />
        {compact && (picker || regions) && (
          <div className="wiki-ranked-lead">
            {regions}
            {picker}
          </div>
        )}
        <MetaFacts
          className="wiki-ranked-facts"
          label={text("Nguồn số liệu", "Where the figures come from")}
          facts={[
            {
              key: "rank",
              icon: <WikiIcon name="stats" size={14} />,
              value: text("Đấu hạng Tinh Anh trở lên", "Ranked, Elite and up"),
            },
            blend?.patch && {
              key: "version",
              icon: <WikiIcon name="patch" size={14} />,
              label: text("Phiên bản", "Version"),
              value: text(
                `Bản ${patchDayLabel(blend.patch.day, blend.patch.timeZone)}`,
                `Version ${patchDayLabel(blend.patch.day, blend.patch.timeZone)}`,
              ),
            },
            blend && {
              key: "blend",
              value: text(
                `Trung bình ${blend.markets.length} khu vực, mỗi nơi tính như nhau`,
                `Average of ${blend.markets.length} regions, each counted alike`,
              ),
            },
            !!blend?.behind.length && {
              key: "behind",
              value: text(
                `${blend.behind.map((code) => marketName(code, locale)).join(", ")} chưa có số liệu của bản này`,
                `No figures of this version yet: ${blend.behind.map((code) => marketName(code, locale)).join(", ")}`,
              ),
            },
            // On a phone the two days stand under the comparison already.
            !blend &&
              !(compact && comparison) && {
                key: "captured",
                icon: <WikiIcon name="season" size={14} />,
                label: text("Thời gian", "Time"),
                value: (
                  <>
                    {text(`${BOARD_DAYS} ngày, tính đến `, `${BOARD_DAYS} days up to `)}
                    {day(latest)}
                  </>
                ),
              },
            !compact &&
              before && {
                key: "before",
                value: (
                  <>
                    {text("so với ", "against ")}
                    {day(before)}
                  </>
                ),
              },
            days != null && {
              key: "age",
              icon: <WikiIcon name="patch" size={14} />,
              value: mixesVersions(days)
                ? text(
                    `${days} ngày sau bản cập nhật, còn lẫn trận của bản trước`,
                    `${days} days into the version, still counting matches of the one before`,
                  )
                : text(`${days} ngày sau bản cập nhật`, `${days} days into the version`),
            },
          ]}
        />
      </div>
      {comparison && (
        <PatchedHeroes
          rows={rows}
          kinds={kinds}
          links={links}
          compact={compact}
          pending={ranked.changesPending}
          onOpen={open}
        />
      )}
      {comparison && (
        <RankedMovers
          rows={rows}
          links={links}
          compact={compact}
          onOpen={open}
          onSeeAll={(rate) => {
            set({ view: null, sort: rate, by: "change" })
            list.current?.scrollIntoView({ behavior: "smooth" })
          }}
        />
      )}
      {blend && <RankedAgreement blend={blend} links={links} compact={compact} onOpen={setOpened} />}
      <section ref={list} className="wiki-ranked-list" aria-labelledby={titleId}>
        <header className="wiki-ranked-head">
          <h2 id={titleId}>{text("Tất cả tướng", "All heroes")}</h2>
          <small role="status">{shown.length === rows.length ? rows.length : `${shown.length}/${rows.length}`}</small>
        </header>
        {compact ? <RankedFilterBar {...filters} /> : <RankedToolbar {...filters} />}
        {view === "map" ? (
          <MetaMap
            rows={rows}
            links={links}
            lit={new Set(shown.map((row) => row.heroId))}
            compact={compact}
            onOpen={setOpened}
          />
        ) : view === "markets" && blend ? (
          <RankedMarkets rows={shown} markets={blend.markets} links={links} compact={compact} onOpen={setOpened} />
        ) : compact ? (
          <RankedRows rows={shown} sort={sort} links={links} kinds={kinds} onOpen={setOpened} />
        ) : (
          <RankedTable
            rows={shown}
            view={view}
            sort={sort}
            ascending={ascending}
            byChange={byChange}
            links={links}
            ranked={ranked}
            onOpen={setOpened}
            onSort={(key) => set({ sort: writeSort(key, key === sort && !ascending, view) })}
          />
        )}
      </section>
      <Dialog open={!!hero} onOpenChange={(next) => !next && setOpened(null)}>
        <DialogContent className="wiki-ranked-dialog" aria-describedby={undefined}>
          {hero && (
            <>
              <header className="wiki-ranked-dialog-head">
                <RankedFace link={links.get(hero.heroId)} code={hero.heroCode} size={44} />
                <DialogTitle>{links.get(hero.heroId)?.name ?? hero.heroCode}</DialogTitle>
                <RankedTier row={hero} size={22} />
                <RankedKinds kinds={kinds.get(hero.heroId)} />
              </header>
              {blend ? (
                <RankedBlendPanel row={hero} blend={blend} path={links.get(hero.heroId)?.path} />
              ) : (
                <RankedHeroPanel row={hero} ranked={ranked} compact={compact} path={links.get(hero.heroId)?.path} />
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
