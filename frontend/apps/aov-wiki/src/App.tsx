import { BetaBar } from "@aov/ui/components/beta-bar"
import { WikiHeader } from "./components/wiki-header"
import { WikiLanguageNote } from "./components/wiki-language-note"
import { WikiHome } from "./features/home/wiki-home"
import { Navigate, Route, Routes, useLocation, useParams, useSearchParams } from "react-router"
import { Suspense } from "react"
import { HeroDirectoryLoading, HeroDetailLoading } from "./features/hero/components/hero-loading"
import { WikiLibraryLayout } from "./layout/wiki-library-layout"
import { SkinDirectoryLoading } from "./features/skins/skin-loading"
import { WarehouseRouteLoading } from "./features/warehouse/warehouse-loading"
import { useWikiAddress } from "./context/wiki-address"
import { useWikiContext, wikiText } from "./context/wiki-context"
import { ContactPage } from "./features/contact/contact-page"
import { WikiLoginCallback } from "./components/wiki-account"
import { WikiFooter } from "./components/wiki-footer"
import { WikiPageScrollbar } from "./components/wiki-page-scrollbar"
import { WikiPhoneDock } from "./components/wiki-phone-dock"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { NotFoundPage } from "./features/not-found/not-found-page"
import { legacyWarehouseTarget, WAREHOUSE_TABS, wikiScrollKey } from "./lib/wiki-catalog"
import { homeMeta } from "./lib/seo/page-meta"
import { buildPath, legacyBuildTarget } from "./lib/build-address"
import { usePageHead } from "./lib/seo/use-page-head"
import { TooltipProvider } from "@aov/ui/components/tooltip"
import { useScrollMemory } from "./lib/use-scroll-memory"
import { useTrail } from "./lib/use-way-up"
import { WikiPageFiles } from "./components/wiki-page-gone"
import { MapSkeleton } from "./features/modes/map/map-skeleton"
import { OnDemandPage, pageFile, usePagesAhead, type PageFile } from "./components/page-files"

/*
 * The home page ships with the app; every other page is loaded when it is first opened, or just before: when a link to
 * it is pointed at, touched or focused.
 */
const pages = {
  terms: pageFile(() => import("./features/terms/terms-page"), "TermsPage"),
  updates: pageFile(() => import("./features/updates/updates-page"), "UpdatesPage"),
  patch: pageFile(() => import("./features/updates/patch-detail-page"), "PatchDetailPage"),
  testServer: pageFile(() => import("./features/updates/test-server-page"), "TestServerPage"),
  heroes: pageFile(() => import("./features/hero/pages/hero-directory"), "HeroDirectory"),
  hero: pageFile(() => import("./features/hero/pages/hero-detail"), "HeroDetailPage"),
  skins: pageFile(() => import("./features/skins/skin-directory"), "SkinDirectory"),
  warehouse: pageFile(() => import("./features/warehouse/warehouse-page"), "default"),
  build: pageFile(() => import("./features/warehouse/build/build-page"), "default"),
  modes: pageFile(() => import("./features/modes/modes-page"), "ModesPage"),
  map: pageFile(() => import("./features/modes/map/map-page"), "MapPage"),
  mode: pageFile(() => import("./features/modes/mode-detail-page"), "ModeDetailPage"),
  videos: pageFile(() => import("./features/videos/videos-page"), "VideosPage"),
  ranked: pageFile(() => import("./features/ranked/ranked-page"), "RankedPage"),
  matchups: pageFile(() => import("./features/matchups/matchups-page"), "MatchupsPage"),
  battlePass: pageFile(() => import("./features/battle-pass/battle-pass-page"), "BattlePassPage"),
  statLimits: pageFile(() => import("./features/stat-limits/stat-limits-page"), "StatLimitsPage"),
  settings: pageFile(() => import("./features/settings/settings-page"), "SettingsPage"),
  officialLinks: pageFile(() => import("./features/official-links/official-links-page"), "OfficialLinksPage"),
  account: pageFile(() => import("./features/account/account-settings-page"), "AccountSettingsPage"),
}

/** Which page an internal path opens, for asking its file ahead; the first match wins. */
const PAGES_AHEAD: readonly (readonly [string, PageFile])[] = [
  ["/hero", pages.heroes],
  ["/hero/*", pages.hero],
  ["/skins", pages.skins],
  ["/videos", pages.videos],
  ["/ranked", pages.ranked],
  ["/matchups/*", pages.matchups],
  ["/battle-pass/*", pages.battlePass],
  [`${buildPath()}/*`, pages.build],
  ["/warehouse/*", pages.warehouse],
  ["/terms/*", pages.terms],
  ["/modes", pages.modes],
  ["/modes/*", pages.mode],
  ["/map/*", pages.map],
  ["/stat-limits", pages.statLimits],
  ["/settings/*", pages.settings],
  ["/updates", pages.updates],
  ["/updates/test-server", pages.testServer],
  ["/updates/:patchCode", pages.patch],
  ["/official-links/*", pages.officialLinks],
  ["/account", pages.account],
]

function HeroDetailRoute() {
  const { heroCode } = useParams()
  return (
    <Suspense fallback={<HeroDetailLoading heroCode={heroCode} />}>
      <OnDemandPage file={pages.hero} />
    </Suspense>
  )
}

function WarehouseRoute() {
  const { tab } = useParams()
  const { search } = useLocation()
  if (!WAREHOUSE_TABS.some((known) => known === tab)) return <Navigate to={legacyWarehouseTarget(search)} replace />
  // The arcana page and enchantment set builders of these tabs are parts of the Build page now.
  const build = legacyBuildTarget(tab, search)
  if (build) return <Navigate to={build} replace />
  return (
    <Suspense fallback={<WarehouseRouteLoading />}>
      <OnDemandPage file={pages.warehouse} />
    </Suspense>
  )
}

function LegacyWarehouseRedirect() {
  const { search } = useLocation()
  return <Navigate to={legacyWarehouseTarget(search)} replace />
}

/** Term links used to point at the home page; they now open the glossary. */
function HomePage() {
  const { locale, href } = useWikiContext()
  const [params] = useSearchParams()
  const term = params.get("term")
  usePageHead(term ? null : homeMeta(locale))
  if (term) return <Navigate to={href(`/terms/${encodeURIComponent(term)}`)} replace />
  return (
    <>
      <WikiHeader home />
      <main
        id="main"
        tabIndex={-1}
        className="flex-1 outline-none"
        aria-label={wikiText(locale, "Nội dung wiki", "Wiki content")}
      >
        <WikiHome />
      </main>
    </>
  )
}

export default function App() {
  const { locale } = useWikiContext()
  const { sentIn } = useWikiAddress()
  const compact = usePageLayout() === "compact"
  const { pathname } = useLocation()
  useScrollMemory(wikiScrollKey(pathname))
  // Each page is written down under its entry of the history, so a link up to it goes back to it (wiki-way-up.tsx).
  useTrail()
  usePagesAhead(PAGES_AHEAD)

  return (
    <>
      <a
        className="fixed -top-25 left-4 z-100 rounded-[4px] bg-primary px-4 py-2.5 text-primary-foreground focus:top-2.5"
        href="#main"
      >
        {wikiText(locale, "Đến nội dung chính", "Skip to content")}
      </a>
      {sentIn ? <WikiLanguageNote /> : <BetaBar />}
      {/* One wait for every tooltip of the Wiki; moving from one to the next opens it at once. */}
      <TooltipProvider delayDuration={120}>
        <WikiPageFiles>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/auth/callback" element={<WikiLoginCallback />} />
            <Route
              path="/account"
              element={
                <Suspense fallback={<WikiHeader />}>
                  <OnDemandPage file={pages.account} />
                </Suspense>
              }
            />
            <Route element={<WikiLibraryLayout />}>
              <Route
                path="/hero"
                element={
                  <Suspense fallback={<HeroDirectoryLoading />}>
                    <OnDemandPage file={pages.heroes} />
                  </Suspense>
                }
              />
              <Route
                path="/skins"
                element={
                  <Suspense fallback={<SkinDirectoryLoading />}>
                    <OnDemandPage file={pages.skins} />
                  </Suspense>
                }
              />
              <Route
                path="/videos"
                element={
                  <Suspense fallback={null}>
                    <OnDemandPage file={pages.videos} />
                  </Suspense>
                }
              />
              <Route
                path="/official-links/:market?"
                element={
                  <Suspense fallback={null}>
                    <OnDemandPage file={pages.officialLinks} />
                  </Suspense>
                }
              />
              <Route
                path="/stat-limits"
                element={
                  <Suspense fallback={null}>
                    <OnDemandPage file={pages.statLimits} />
                  </Suspense>
                }
              />
              <Route
                path="/ranked"
                element={
                  <Suspense fallback={null}>
                    <OnDemandPage file={pages.ranked} />
                  </Suspense>
                }
              />
              <Route
                path="/matchups/:heroCode?"
                element={
                  <Suspense fallback={null}>
                    <OnDemandPage file={pages.matchups} />
                  </Suspense>
                }
              />
              {["/battle-pass", "/battle-pass/:pass"].map((path) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <Suspense fallback={null}>
                      <OnDemandPage file={pages.battlePass} />
                    </Suspense>
                  }
                />
              ))}
              <Route path="/warehouse" element={<LegacyWarehouseRedirect />} />
              <Route
                path={`${buildPath()}/:heroCode?`}
                element={
                  <Suspense fallback={<WarehouseRouteLoading />}>
                    <OnDemandPage file={pages.build} />
                  </Suspense>
                }
              />
              <Route path="/warehouse/:tab/:entryCode?" element={<WarehouseRoute />} />
              {["/settings", "/settings/:tab"].map((path) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <Suspense fallback={null}>
                      <OnDemandPage file={pages.settings} />
                    </Suspense>
                  }
                />
              ))}
              {["/terms", "/terms/:termId"].map((path) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <Suspense fallback={null}>
                      <OnDemandPage file={pages.terms} />
                    </Suspense>
                  }
                />
              ))}
              <Route
                path="/modes"
                element={
                  <Suspense fallback={null}>
                    <OnDemandPage file={pages.modes} />
                  </Suspense>
                }
              />
              {["/modes/:code", "/modes/:code/:tab"].map((path) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <Suspense fallback={null}>
                      <OnDemandPage file={pages.mode} />
                    </Suspense>
                  }
                />
              ))}
              {["/map", "/map/:code"].map((path) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <Suspense fallback={<MapSkeleton />}>
                      <OnDemandPage file={pages.map} />
                    </Suspense>
                  }
                />
              ))}
              <Route
                path="/updates"
                element={
                  <Suspense fallback={null}>
                    <OnDemandPage file={pages.updates} />
                  </Suspense>
                }
              />
              <Route
                path="/updates/test-server"
                element={
                  <Suspense fallback={null}>
                    <OnDemandPage file={pages.testServer} />
                  </Suspense>
                }
              />
              <Route
                path="/updates/:patchCode"
                element={
                  <Suspense fallback={null}>
                    <OnDemandPage file={pages.patch} />
                  </Suspense>
                }
              />
            </Route>
            <Route path="/hero/:heroCode" element={<HeroDetailRoute />} />
            <Route path="/hero/:heroCode/:formKey" element={<HeroDetailRoute />} />
            <Route path="/hero/*" element={<HeroDetailRoute />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </WikiPageFiles>
      </TooltipProvider>
      <WikiFooter />
      {compact && <WikiPhoneDock />}
      <WikiPageScrollbar />
    </>
  )
}
