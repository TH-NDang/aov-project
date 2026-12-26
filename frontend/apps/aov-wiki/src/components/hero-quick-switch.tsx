import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { localeText } from "@aov/ui/lib/locale-text"
import { Fragment, useMemo, useRef, useState, type ReactElement, type ReactNode, type RefObject } from "react"
import { useQuery } from "@tanstack/react-query"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@aov/ui/components/sheet"
import { WikiIcon } from "./wiki-icon"
import { WikiImage } from "./wiki-image"
import { WikiTip } from "./wiki-tip"
import { useWikiContext, wikiText } from "../context/wiki-context"
import { heroCatalogQuery, type HeroListItem } from "../lib/hero-api"
import { formsTogether, libraryHeroes } from "../lib/hero-forms"
import { HeroSwitchLetterTile, HeroSwitchTile, HeroSwitchTileSkeleton } from "./hero-switch-tile"
import { heroRuns } from "../lib/hero-order"
import { readRecentHeroes } from "../lib/recent-heroes"
import { rankedHeroes, readRankedOrder, rememberRankedOrder } from "../lib/hero-list-order"
import { HeroSwitchOrder } from "./hero-switch-order"
import { usePublishedChanges } from "../lib/wiki-patch-changes"
import { PatchName } from "./hero-patch-name"
import { Link, useNavigate } from "react-router"
import {
  HERO_POSITIONS,
  HERO_ROLES,
  localizedHeroOptions,
  normalizedHeroSearch,
  type HeroPosition,
  type HeroRole,
} from "../lib/hero-classifications"
import { HeroFilterChips } from "./hero-filter-chips"
import { useDragScroll } from "@aov/ui/hooks/use-drag-scroll"
import "./hero-quick-switch.css"

/** Two rows of recent heroes on a phone, one on a wide panel. */
const RECENT_SHOWN = 8

/** The hero's own page, where a picked hero goes unless the switch is told otherwise. */
const heroPage = (code: string) => `/hero/${code}`

/** What a page that narrows itself to one hero, such as the skins, asks of the list instead of the usual one. */
export interface HeroListShape {
  /** Each hero once, not each of its forms, for what belongs to the hero as a whole. */
  whole?: boolean
  /** A group first, in place of the heroes the update changed (whose marks go too): its heading, its heroes in order. */
  lead?: { title: string; codes: readonly string[] }
  /** A count at the foot of each hero's picture; `empty` draws a count of none quieter. */
  note?: (hero: HeroListItem) => { value: string; label: string; empty?: boolean } | undefined
  /**
   * An order beside the names, such as the most skins first: the page it belongs to (which keeps the reader's choice),
   * its words, the count that orders the heroes, and the headings of the heroes with some and of those with none, who
   * close the list so they can still be picked.
   */
  rank?: { page: string; label: string; count: (hero: HeroListItem) => number; title: string; noneTitle: string }
  /** The list's own title. */
  title?: string
  /** The words of the way to leave the hero out. */
  clearLabel?: string
}

function HeroPicker({
  currentHeroId,
  returnTo,
  heroPath,
  clearPath,
  onPick,
  onHero,
  searchRef,
  shape,
}: {
  currentHeroId?: string
  returnTo?: string
  shape?: HeroListShape
  /** Where a picked hero goes; without it, the hero's own page (a form's place on its hero's page). */
  heroPath?: (code: string) => string
  clearPath?: string
  onPick: () => void
  onHero?: (code: string) => void
  searchRef: RefObject<HTMLInputElement | null>
}) {
  const wide = usePageLayout() === "wide"
  const scope = useWikiContext()
  const { locale } = scope
  const t = localeText(locale)
  const roleOptions = localizedHeroOptions(HERO_ROLES, locale)
  const positionOptions = localizedHeroOptions(HERO_POSITIONS, locale)
  const query = useQuery(heroCatalogQuery(scope))
  const laneScroll = useDragScroll<HTMLDivElement>("horizontal")
  const roleScroll = useDragScroll<HTMLDivElement>("horizontal")
  const [search, setSearch] = useState("")
  const [role, setRole] = useState<HeroRole | null>(null)
  const [position, setPosition] = useState<HeroPosition | null>(null)
  const navigate = useNavigate()
  // Read once as the list opens: the heroes this reader opened last, without the one being read.
  const [recentCodes] = useState(readRecentHeroes)
  const rank = shape?.rank
  const [rankedChoice, setRankedChoice] = useState(() => !!rank && readRankedOrder(rank.page))
  const needle = normalizedHeroSearch(search)
  // A hero with forms is listed as each of its forms, side by side, as the hero library lists them (ADR-024), unless the
  // page reads the hero as a whole.
  const whole = !!shape?.whole
  const all = useMemo(() => {
    const items = query.data?.items ?? []
    return whole ? [...items] : libraryHeroes(items)
  }, [query.data, whole])
  const lead = shape?.lead
  const leading = lead ? lead.codes.flatMap((code) => all.filter((hero) => hero.code === code)) : []
  const noteOf = (hero: HeroListItem) => shape?.note?.(hero)
  const pathOf = (hero: HeroListItem) => (heroPath ? heroPath(hero.code) : (hero.path ?? heroPage(hero.code)))
  const recent = recentCodes
    .flatMap((code) => all.filter((hero) => hero.code === code && hero.id !== currentHeroId))
    .slice(0, RECENT_SHOWN)
  // What the update being read did to each hero; a change can be recorded on a form of the hero (ADR-024).
  const changes = usePublishedChanges("HERO")
  const update = changes.patches.length === 1 ? changes.patches[0]?.variant : undefined
  const kindById = new Map([...changes.subjects.values()].map((subject) => [subject.id, subject.kind]))
  const kindOf = (hero: HeroListItem) => (lead ? undefined : kindById.get(hero.id))
  const changed = all.filter((hero) => kindOf(hero))
  // Unfiltered, every hero is listed by the name the reader sees, each letter opened by its index tile as in the library.
  const runs = heroRuns(all, "name", {
    standings: new Map(),
    difficultyMaximum: 10,
    bandLabel: (band) => band,
    unplaced: "",
    locale,
  }).map((run) => ({ ...run, heroes: formsTogether(run.heroes) }))
  const heroes = all.filter(
    (hero) =>
      (!role || hero.roles.includes(role)) &&
      (!position || hero.positions?.includes(position)) &&
      (!needle || normalizedHeroSearch(`${hero.name} ${hero.code}`).includes(needle)),
  )
  const hasFilters = !!search || !!role || !!position
  // The ranked order lists the heroes found in two groups, those with some first and highest first, and nothing else.
  const ranked = rank && rankedChoice ? rankedHeroes(heroes, rank.count, locale) : null
  const roleLabel = roleOptions.find((option) => option.value === role)?.label
  const positionLabel = positionOptions.find((option) => option.value === position)?.label
  const filterLabel = [positionLabel, roleLabel].filter(Boolean).join(" · ")

  const laneChips = (layout: "sheet" | "icons") => (
    <HeroFilterChips
      label={wikiText(locale, "Vị trí", "Lane")}
      options={positionOptions}
      selected={position ? [position] : []}
      onToggle={(value) => setPosition((current) => (current === value ? null : value))}
      layout={layout}
    />
  )
  const roleChips = (layout: "sheet" | "icons") => (
    <HeroFilterChips
      label={wikiText(locale, "Vai trò", "Role")}
      options={roleOptions}
      selected={role ? [role] : []}
      onToggle={(value) => setRole((current) => (current === value ? null : value))}
      layout={layout}
    />
  )

  const tile = (hero: HeroListItem) => (
    <HeroSwitchTile
      key={hero.id}
      hero={hero}
      to={pathOf(hero)}
      from={returnTo}
      current={hero.id === currentHeroId}
      kind={kindOf(hero)}
      note={noteOf(hero)}
      onPick={onPick}
      onTake={onHero}
    />
  )

  function chooseOrder(next: boolean) {
    if (!rank) return
    setRankedChoice(next)
    rememberRankedOrder(rank.page, next)
  }

  const rankedGroup = (id: string, title: string, members: HeroListItem[]) =>
    members.length > 0 && (
      <section className="wiki-hero-switch-group" aria-labelledby={id}>
        <h3 id={id}>
          {title}
          <small>{members.length}</small>
        </h3>
        <div className="wiki-hero-switch-grid">{members.map(tile)}</div>
      </section>
    )

  function resetFilters() {
    setSearch("")
    setRole(null)
    setPosition(null)
    searchRef.current?.focus()
  }

  return (
    <>
      <div className="wiki-hero-switch-controls">
        <div className="wiki-hero-switch-heading">
          <div className="wiki-hero-switch-title">
            <SheetTitle>{shape?.title ?? wikiText(locale, "Chọn tướng", "Choose a hero")}</SheetTitle>
            {query.isSuccess && (
              <small
                role="status"
                aria-label={`${filterLabel ? `${filterLabel}: ` : ""}${heroes.length} ${wikiText(locale, "tướng", heroes.length === 1 ? "hero" : "heroes")}`}
              >
                {heroes.length}
              </small>
            )}
          </div>
          <SheetDescription className="sr-only">
            {wikiText(
              locale,
              "Tìm và chuyển nhanh sang một tướng đã xuất bản.",
              "Find and switch to a published hero.",
            )}
          </SheetDescription>
          {/* A page that stands without a hero, such as a build, offers to leave the hero out. */}
          {clearPath && currentHeroId && (
            <Link className="wiki-hero-switch-clear" to={scope.href(clearPath)} onClick={onPick}>
              <WikiIcon name="close" size={14} />
              {shape?.clearLabel ?? wikiText(locale, "Bỏ chọn tướng", "No hero")}
            </Link>
          )}
          {/* On a phone the sheet rises from the bottom and closes by a tap above it or a pull down: no X. */}
          {wide && (
            <SheetClose
              className="wiki-hero-switch-close"
              aria-label={wikiText(locale, "Đóng danh sách tướng", "Close hero picker")}
              title={t("Đóng", "Close")}
            >
              <WikiIcon name="close" />
            </SheetClose>
          )}
        </div>
        <label className="wiki-hero-switch-search">
          <WikiIcon name="search" size={18} />
          <span className="sr-only">{wikiText(locale, "Tìm tên hoặc mã tướng", "Search hero name or code")}</span>
          <input
            ref={searchRef}
            type="search"
            enterKeyHint="go"
            onKeyDown={(event) => {
              // Enter opens the first hero found, so typing part of a name and Enter is a whole switch.
              const first = heroes[0]
              if (event.key !== "Enter" || !first || !needle) return
              event.preventDefault()
              onPick()
              if (first.id === currentHeroId) return
              if (onHero) onHero(first.code)
              else void navigate(scope.href(pathOf(first)), { state: returnTo ? { from: returnTo } : undefined })
            }}
            placeholder={wikiText(locale, "Tìm tên tướng…", "Search hero names…")}
            maxLength={120}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        {/* One choice per group: picking the chosen chip again shows every lane or role. On a phone each group is a
            row of marks, each named by a tip, so the list keeps the screen. */}
        <div className="wiki-hero-switch-filters" ref={laneScroll.ref} {...laneScroll.handlers}>
          {laneChips(wide ? "sheet" : "icons")}
        </div>
        <div className="wiki-hero-switch-filters" ref={roleScroll.ref} {...roleScroll.handlers}>
          {roleChips(wide ? "sheet" : "icons")}
        </div>
      </div>
      <div className="wiki-hero-switch-scroll">
        {/* Outside the lists it orders, so the choice just pressed keeps the focus as the list changes under it. */}
        {rank && heroes.length > 0 && <HeroSwitchOrder label={rank.label} ranked={!!ranked} onChange={chooseOrder} />}
        {query.isPending ? (
          <div
            className="wiki-hero-switch-grid"
            aria-busy="true"
            aria-label={wikiText(locale, "Đang tải danh sách tướng", "Loading the hero list")}
          >
            {Array.from({ length: 24 }, (_, index) => (
              <HeroSwitchTileSkeleton key={index} />
            ))}
          </div>
        ) : query.isError && !query.data ? (
          <div className="wiki-hero-switch-state" role="status">
            <p>{wikiText(locale, "Chưa thể tải danh sách tướng.", "Could not load heroes.")}</p>
            <button type="button" disabled={query.isFetching} onClick={() => void query.refetch()}>
              {t("Thử lại", "Retry")}
            </button>
          </div>
        ) : !heroes.length ? (
          <div className="wiki-hero-switch-state" role="status">
            <p>
              {hasFilters
                ? wikiText(locale, "Không tìm thấy tướng phù hợp.", "No matching heroes.")
                : wikiText(locale, "Chưa có tướng được xuất bản.", "No heroes have been published yet.")}
            </p>
            {hasFilters && (
              <button type="button" onClick={resetFilters}>
                {wikiText(locale, "Xóa bộ lọc", "Clear filters")}
              </button>
            )}
          </div>
        ) : ranked && rank ? (
          <>
            {rankedGroup("wiki-hero-switch-ranked", rank.title, ranked.ranked)}
            {rankedGroup("wiki-hero-switch-none", rank.noneTitle, ranked.none)}
          </>
        ) : (
          <>
            {!hasFilters && lead && leading.length > 0 && (
              <section className="wiki-hero-switch-group" aria-labelledby="wiki-hero-switch-lead">
                <h3 id="wiki-hero-switch-lead">
                  {lead.title}
                  <small>{leading.length}</small>
                </h3>
                <div className="wiki-hero-switch-grid">{leading.map(tile)}</div>
              </section>
            )}
            {!hasFilters && recent.length > 0 && (
              <section className="wiki-hero-switch-group" aria-labelledby="wiki-hero-switch-recent">
                <h3 id="wiki-hero-switch-recent">{wikiText(locale, "Xem gần đây", "Recently viewed")}</h3>
                <div className="wiki-hero-switch-grid">
                  {recent.map((hero) => (
                    <HeroSwitchTile
                      key={hero.id}
                      hero={hero}
                      to={pathOf(hero)}
                      from={returnTo}
                      current={false}
                      kind={kindOf(hero)}
                      note={noteOf(hero)}
                      onPick={onPick}
                      onTake={onHero}
                    />
                  ))}
                </div>
              </section>
            )}
            {!hasFilters && changed.length > 0 && (
              <section className="wiki-hero-switch-group" aria-labelledby="wiki-hero-switch-changed">
                <h3 id="wiki-hero-switch-changed">
                  {update ? (
                    <>
                      {wikiText(locale, "Đổi ở bản ", "Changed in ")}
                      <PatchName patch={update} />
                    </>
                  ) : (
                    wikiText(locale, "Đổi ở bản này", "Changed in this update")
                  )}
                  <small>{changed.length}</small>
                </h3>
                <div className="wiki-hero-switch-grid">
                  {changed.map((hero) => (
                    <HeroSwitchTile
                      key={hero.id}
                      hero={hero}
                      to={pathOf(hero)}
                      from={returnTo}
                      current={hero.id === currentHeroId}
                      kind={kindOf(hero)}
                      note={noteOf(hero)}
                      onPick={onPick}
                      onTake={onHero}
                    />
                  ))}
                </div>
              </section>
            )}
            <section className="wiki-hero-switch-group" aria-labelledby="wiki-hero-switch-all">
              <h3 id="wiki-hero-switch-all">
                {hasFilters ? wikiText(locale, "Kết quả", "Results") : wikiText(locale, "Tất cả tướng", "All heroes")}
              </h3>
              <div className="wiki-hero-switch-grid">
                {hasFilters
                  ? heroes.map(tile)
                  : runs.map((run) => (
                      <Fragment key={run.key}>
                        {run.label !== null && <HeroSwitchLetterTile letter={run.label} count={run.heroes.length} />}
                        {run.heroes.map(tile)}
                      </Fragment>
                    ))}
              </div>
            </section>
          </>
        )}
      </div>
    </>
  )
}

/**
 * Opens the hero list to switch to another hero. Beside the name the hero's own face is the button, a small gold badge
 * at its foot saying it opens the list (owner's choice, 06/12/2026); where the name is not on screen (the phone header
 * after scrolling, the side column) it carries the hero's picture and name with a chevron, as a picker does, so the
 * reader sees whose page this is and what the button changes.
 */
export function HeroQuickSwitch({
  currentHeroId,
  returnTo,
  named,
  heroPath,
  onHero,
  clearPath,
  label: ownLabel,
  shape,
  trigger,
  children,
}: {
  /** The hero on screen; none on a page that can stand without one. */
  currentHeroId?: string
  returnTo?: string
  /** `blank` names the button for a page with no hero yet: a hero mark stands for the picture. */
  named?: { name: string; head?: string; blank?: boolean }
  /** The internal path a picked hero opens, such as the same page for that hero; by default the hero's own page. */
  heroPath?: (code: string) => string
  /** Takes the picked hero in place of opening any page, for one that keeps several. */
  onHero?: (code: string) => void
  /** Where leaving the hero out goes, on a page that stands without one. */
  clearPath?: string
  label?: string
  /** The list a page that narrows itself to one hero asks for. */
  shape?: HeroListShape
  /** A button of the page's own that opens the list, in place of the face or the named button. */
  trigger?: ReactElement
  /** The hero's face, which is the button when it is not named. */
  children?: ReactNode
}) {
  const { locale } = useWikiContext()
  const [open, setOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const label = ownLabel ?? wikiText(locale, "Đổi tướng nhanh", "Switch hero")

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      {trigger ? (
        <SheetTrigger asChild>{trigger}</SheetTrigger>
      ) : (
        <WikiTip title={label}>
          <SheetTrigger asChild>
            {named ? (
              <button
                type="button"
                className="wiki-hero-switch-named"
                aria-label={named.blank ? label : `${named.name}. ${label}`}
              >
                <span className="wiki-hero-switch-named-head" aria-hidden="true">
                  {named.head ? (
                    <WikiImage src={named.head} frameWidth={64} alt="" width="28" height="28" decoding="async" />
                  ) : named.blank ? (
                    <WikiIcon name="hero" size={16} />
                  ) : (
                    named.name.charAt(0)
                  )}
                </span>
                <span className="wiki-hero-switch-named-name">{named.name}</span>
                <WikiIcon name="chevron" size={16} />
              </button>
            ) : (
              <button type="button" className="wiki-hero-switch-face" aria-label={label}>
                {children}
                <span className="wiki-hero-switch-face-badge" aria-hidden="true">
                  <WikiIcon name="swap" size={13} weight="bold" />
                </span>
              </button>
            )}
          </SheetTrigger>
        </WikiTip>
      )}
      <SheetContent
        side="left"
        className="wiki-hero-switch-panel ease-out data-[state=open]:duration-200 data-[state=closed]:duration-150 motion-reduce:animate-none"
        showCloseButton={false}
        onOpenAutoFocus={(event) => {
          // A touch keyboard would cover the heroes, so only a mouse or a keyboard starts in the search field.
          if (window.matchMedia("(pointer: coarse)").matches) return
          event.preventDefault()
          searchRef.current?.focus({ preventScroll: true })
        }}
      >
        <HeroPicker
          currentHeroId={currentHeroId}
          returnTo={returnTo}
          heroPath={heroPath}
          clearPath={clearPath}
          searchRef={searchRef}
          shape={shape}
          onPick={() => setOpen(false)}
          onHero={onHero}
        />
      </SheetContent>
    </Sheet>
  )
}
