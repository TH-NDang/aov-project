import { useEffect, useMemo, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { HeroQuickSwitch } from "../../../components/hero-quick-switch"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { heroCatalogQuery, type HeroListItem } from "../../../lib/hero-api"
import { buildHeroOf } from "../../../lib/hero-forms"
import { BUILD_KEYS, buildHref, buildPath, isEmptyBuild, readBuildQuery } from "../../../lib/build-address"
import { readBuildLook, WHOLE_LOOK, type BuildLook } from "../../../lib/build-look"
import { buildMeta, notFoundMeta } from "../../../lib/seo/page-meta"
import { useMediaQuery } from "../../../lib/use-media-query"
import { useVersionHolding } from "../../../lib/use-version-holding"
import { warehouseCatalogQuery } from "../../../lib/warehouse-api"
import { usePageHead } from "../../../lib/seo/use-page-head"
import { BuildBench, STATS_BESIDE, type BuildChange } from "./build-bench"
import { revealBuildPanel } from "./build-board"
import { BuildLead } from "./build-lead"
import { BuildHead } from "./build-head"
import { isBuildPart, readBuildItems } from "./build-model"
import { BuildPicks } from "./build-picks"
import { BuildTools } from "./build-tools"
import { BuildView } from "./build-view"
import { readPageBuild } from "./page-build"
import { sharedBuildMeta } from "./shared-build"
import { useBuildCatalog } from "./use-build-catalog"
import { useBuildSkins } from "./use-build-skins"
import "./build-page.css"

const NO_HEROES: HeroListItem[] = []

/**
 * The armory's Build page: a whole build (six items, enchantments, an arcana page and a talent) made on one board,
 * kept in the address so a link shares it. A hero is optional; picking one offers its recommended builds to start
 * from and counts the hero's own stats in what the build adds up to. A link made to share a build says how it is shown
 * (`show=`, ADR-092), and opens as a page to read.
 */
export default function BuildPage() {
  const scope = useWikiContext()
  const { locale } = scope
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const beside = useMediaQuery(STATS_BESIDE)
  const navigate = useNavigate()
  const { heroCode } = useParams()
  const [params, setParams] = useSearchParams()
  const catalog = useBuildCatalog()
  const heroes = useQuery(heroCatalogQuery(scope))
  const hero = useMemo(() => buildHeroOf(heroes.data?.items ?? [], heroCode), [heroes.data, heroCode])
  const query = readBuildQuery(params)
  const empty = isEmptyBuild(query)
  const sent = empty ? null : readBuildLook(params)
  const { skins } = useBuildSkins(hero, heroes.data?.items ?? NO_HEROES, !!sent?.skin)
  // How the build will be shown once it is shared: as the link that brought it here says, until the reader changes it.
  const [chosen, setChosen] = useState<BuildLook | null>(null)
  const requested = params.get("part")
  const part = isBuildPart(requested) ? requested : "items"
  const known = catalog.item
  const items = useMemo(
    () =>
      readBuildItems(query.items, (code) => {
        const entry = known.get(code)
        return entry && { group: entry.content.categoryCode }
      }),
    [query.items, known],
  )

  // A build with an item this version does not have opens at one that has them all.
  const codes = (query.items ?? "").split(",").filter(Boolean)
  const incomplete = !catalog.loading && !catalog.failed && codes.some((code) => !known.has(code))
  const seeking = useVersionHolding(incomplete ? codes.join() : "", async (client, version) => {
    const entries = await client.fetchQuery({ ...warehouseCatalogQuery("items", version), meta: undefined })
    const held = new Set(entries.map((entry) => entry.code))
    return codes.every((code) => held.has(code))
  })
  const loading = catalog.loading || seeking

  // A build on the board is described as its link is, so the share panel previews what a chat app will get (ADR-066).
  const search = params.size ? `?${params}` : ""
  const shared = useMemo(
    () => (loading || (heroCode && !hero) ? null : readPageBuild(query, catalog, hero, locale, { look: sent, skins })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the build and its look are read from the search alone
    [catalog, loading, hero, heroCode, locale, search, skins],
  )
  usePageHead(
    (shared && sharedBuildMeta(shared, locale)) ??
      (hero
        ? buildMeta(hero, locale)
        : heroCode && heroes.isSuccess
          ? notFoundMeta(locale, buildPath(heroCode), "builds")
          : null),
  )

  // A hero named by id, by an earlier code or by the code of the hero holding it moves to the address of its code.
  useEffect(() => {
    if (hero && heroCode !== hero.code)
      void navigate({ pathname: buildPath(hero.code), search: window.location.search }, { replace: true })
  }, [hero, heroCode, navigate])

  function change(values: BuildChange) {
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

  function toggleOverview() {
    change({ part: part === "overview" ? null : "overview" })
    if (!wide) revealBuildPanel()
  }

  const heroHead = (hero?.head ?? hero?.portrait)?.currentVersion?.url
  const sharing = {
    ...{ hero, heroes: heroes.data?.items ?? NO_HEROES, query, catalog },
    ...{ look: chosen ?? sent ?? WHOLE_LOOK, onLook: setChosen },
  }

  if (sent && !catalog.failed && (loading || heroes.isPending))
    return (
      <div className="wiki-build-page">
        <div className="wiki-build-state" aria-busy="true">
          <span className="wiki-build-state-panel" />
          <span className="wiki-build-state-panel" />
        </div>
      </div>
    )
  if (sent && shared)
    return (
      <div className="wiki-build-page">
        <BuildView build={shared} items={items} {...sharing} />
      </div>
    )

  const top = (
    <>
      <BuildLead>
        {/* The same switch as the hero page, opening this page for the hero picked. */}
        <HeroQuickSwitch
          currentHeroId={hero?.id}
          named={hero ? { name: hero.name, head: heroHead } : { name: text("Chọn tướng", "Pick a hero"), blank: true }}
          label={text("Chọn tướng cho build", "Pick the build's hero")}
          // Another hero keeps the build and the open part: only the path changes.
          heroPath={(code) => `${buildPath(code)}${search}`}
          clearPath={`${buildPath()}${search}`}
        />
        <BuildTools
          sharing={sharing}
          empty={empty}
          whole={beside ? undefined : { open: part === "overview", onToggle: toggleOverview }}
          onReset={() => change(Object.fromEntries(BUILD_KEYS.map((key) => [key, null])))}
          onPaste={(build) => void navigate(scope.href(buildHref(build.hero ?? hero?.code ?? heroCode, build.query)))}
        />
      </BuildLead>
      {heroCode && (
        <BuildPicks
          heroCode={hero?.code ?? heroCode}
          current={query}
          catalog={catalog}
          onApply={(next) => change({ ...next })}
        />
      )}
    </>
  )

  return (
    <div className="wiki-build-page">
      <BuildHead wide={wide} />
      {catalog.failed ? (
        <div className="wiki-build-state" role="status">
          <p>{text("Chưa tải được kho trang bị.", "The armory could not be loaded.")}</p>
          <button type="button" onClick={catalog.retry}>
            {text("Thử lại", "Retry")}
          </button>
        </div>
      ) : loading ? (
        <div className="wiki-build-state" aria-busy="true">
          <span className="wiki-build-state-bar" />
          <span className="wiki-build-state-panel" />
        </div>
      ) : (
        <BuildBench {...{ hero, query, items, part, catalog, top }} onChange={change} />
      )}
    </div>
  )
}
