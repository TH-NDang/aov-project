import { useEffect, useMemo, useRef } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { HeroQuickSwitch } from "../../../components/hero-quick-switch"
import { WikiVersionPicker } from "../../../components/wiki-version-picker"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { heroCatalogQuery } from "../../../lib/hero-api"
import { libraryHeroes, namesHero } from "../../../lib/hero-forms"
import {
  BUILD_KEYS,
  buildHref,
  buildPath,
  isEmptyBuild,
  readBuildQuery,
  writeBuildItems,
  type BuildQuery,
} from "../../../lib/build-address"
import { buildMeta, notFoundMeta } from "../../../lib/seo/page-meta"
import { usePageHead } from "../../../lib/seo/use-page-head"
import { SECTION_NAMES } from "../../../lib/wiki-sections"
import { BuildArcana } from "./build-arcana"
import { BuildEnchantments } from "./build-enchantments"
import { BuildFit } from "./build-fit"
import { BuildHead } from "./build-head"
import { BuildItems } from "./build-items"
import { isBuildPart, readBuildItems, type BuildPart } from "./build-model"
import { BuildPicks } from "./build-picks"
import { BUILD_PANEL_ID, BuildPlate, buildTabId } from "./build-plate"
import { BuildSpell } from "./build-spell"
import { BuildTools } from "./build-tools"
import { BuildTotals } from "./build-totals"
import { useBuildCatalog } from "./use-build-catalog"
import "./build-page.css"

type Change = Partial<Record<keyof BuildQuery | "part", string | null>>

/**
 * The armory's Build page: a whole build (six items, enchantments, an arcana page and a talent) made on one board,
 * kept in the address so a link shares it. A hero is optional; picking one offers its recommended builds to start
 * from.
 */
export default function BuildPage() {
  const scope = useWikiContext()
  const { locale } = scope
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const navigate = useNavigate()
  const { heroCode } = useParams()
  const [params, setParams] = useSearchParams()
  const catalog = useBuildCatalog()
  const heroes = useQuery(heroCatalogQuery(scope))
  // A build is for one form of a hero with forms (ADR-024); the hero's own code opens its first form.
  const library = useMemo(() => libraryHeroes(heroes.data?.items ?? []), [heroes.data])
  const holder = heroes.data?.items.find(
    (entry) => entry.forms?.length && (entry.code === heroCode || entry.id === heroCode),
  )
  const hero = holder
    ? library.find((entry) => entry.id === holder.forms![0]!.id)
    : library.find((entry) => namesHero(entry, heroCode))
  const query = readBuildQuery(params)
  const requested = params.get("part")
  const part: BuildPart = isBuildPart(requested) ? requested : "items"
  const panel = useRef<HTMLDivElement>(null)
  const known = catalog.item
  const items = useMemo(
    () =>
      readBuildItems(query.items, (code) => {
        const entry = known.get(code)
        return entry && { group: entry.content.categoryCode }
      }),
    [query.items, known],
  )

  usePageHead(
    hero
      ? buildMeta(hero, locale)
      : heroCode && heroes.isSuccess
        ? notFoundMeta(locale, buildPath(heroCode), "builds")
        : null,
  )

  // A hero named by id, by an earlier code or by the code of the hero holding it moves to the address of its code.
  useEffect(() => {
    if (hero && heroCode !== hero.code)
      void navigate({ pathname: buildPath(hero.code), search: window.location.search }, { replace: true })
  }, [hero, heroCode, navigate])

  function change(values: Change) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(values)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true },
    )
  }

  function openPart(next: BuildPart) {
    change({ part: next === "items" ? null : next })
    // On a phone the editor sits under the board; it comes into view.
    if (!wide) requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "start", behavior: "smooth" }))
  }

  // Another hero keeps the build and the open part: only the path changes.
  const search = params.size ? `?${params}` : ""
  const heroHead = (hero?.head ?? hero?.portrait)?.currentVersion?.url

  const empty = isEmptyBuild(query)
  const share = scope.link(buildHref(hero?.code ?? heroCode, query))
  const intro = {
    title: text(...SECTION_NAMES.builds!),
    count: hero?.name,
    // Builds are recorded at released versions only.
    corner: <WikiVersionPicker appearance="pill" testBuilds={false} />,
    wide,
  }

  return (
    <div className="wiki-build-page">
      <BuildHead intro={intro} hero={hero} items={items} catalog={catalog} />
      <section className="wiki-build-start" aria-label={text("Tướng và build đề cử", "Hero and recommended builds")}>
        <div className="wiki-build-start-row">
          {/* The same switch as the hero page, opening this page for the hero picked. */}
          <HeroQuickSwitch
            currentHeroId={hero?.id}
            named={
              hero ? { name: hero.name, head: heroHead } : { name: text("Chọn tướng", "Pick a hero"), blank: true }
            }
            label={text("Chọn tướng cho build", "Pick the build's hero")}
            heroPath={(code) => `${buildPath(code)}${search}`}
            clearPath={`${buildPath()}${search}`}
          />
          <BuildTools
            link={new URL(share, window.location.origin).href}
            empty={empty}
            onReset={() => change(Object.fromEntries(BUILD_KEYS.map((key) => [key, null])))}
            onPaste={(build) => void navigate(scope.href(buildHref(build.hero ?? hero?.code ?? heroCode, build.query)))}
          />
        </div>
        {heroCode ? (
          <BuildPicks
            heroCode={hero?.code ?? heroCode}
            current={query}
            catalog={catalog}
            onApply={(next) => change({ ...next })}
          />
        ) : (
          <p className="wiki-build-start-hint">
            {text(
              "Chọn tướng để lấy build đề cử, hoặc tự lên build bên dưới.",
              "Pick a hero to start from a recommended build, or make your own below.",
            )}
          </p>
        )}
      </section>
      {catalog.failed ? (
        <div className="wiki-build-state" role="status">
          <p>{text("Chưa tải được kho trang bị.", "The armory could not be loaded.")}</p>
          <button type="button" onClick={catalog.retry}>
            {text("Thử lại", "Retry")}
          </button>
        </div>
      ) : catalog.loading ? (
        <div className="wiki-build-state" aria-busy="true">
          <span className="wiki-build-state-bar" />
          <span className="wiki-build-state-panel" />
        </div>
      ) : (
        <>
          <div className="wiki-build-board">
            <BuildPlate query={query} items={items} part={part} onPart={openPart} catalog={catalog} />
            <BuildTotals query={query} items={items} catalog={catalog} />
            <BuildFit hero={hero} query={query} items={items} catalog={catalog} />
          </div>
          <div
            ref={panel}
            id={BUILD_PANEL_ID}
            role="tabpanel"
            aria-labelledby={buildTabId(part)}
            className="wiki-build-panel"
            data-part={part}
          >
            {part === "items" ? (
              <BuildItems
                items={items}
                catalog={catalog}
                onChange={(next) => change({ items: writeBuildItems(next) })}
              />
            ) : part === "enchantments" ? (
              <BuildEnchantments
                entries={catalog.enchantmentEntries}
                groups={catalog.branches}
                value={query.set}
                onChange={(set) => change({ set })}
              />
            ) : part === "arcana" ? (
              <BuildArcana
                entries={catalog.arcanaEntries}
                value={query.slots}
                onChange={(slots) => change({ slots })}
              />
            ) : (
              <BuildSpell value={query.spell} catalog={catalog} onChange={(spell) => change({ spell })} />
            )}
          </div>
        </>
      )}
    </div>
  )
}
