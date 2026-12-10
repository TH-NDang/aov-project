import { WikiHeader } from "./components/wiki-header"
import { WikiHome } from "./features/home/wiki-home"
import { Navigate, Route, Routes, useLocation, useParams, useSearchParams } from "react-router"
import { lazy, Suspense } from "react"
import { HeroDirectoryLoading, HeroDetailLoading } from "./features/hero/components/hero-loading"
import { WikiLibraryLayout } from "./layout/wiki-library-layout"
import { SkinDirectoryLoading } from "./features/skins/skin-loading"
import { WarehouseRouteLoading } from "./features/warehouse/warehouse-loading"
import { useWikiContext, wikiText } from "./context/wiki-context"
import { ContactPage } from "./features/contact/contact-page"
import { WikiLoginCallback } from "./components/wiki-account"
import { WikiFooter } from "./components/wiki-footer"
import { NotFoundPage } from "./features/not-found/not-found-page"
import { legacyWarehouseTarget, WAREHOUSE_TABS, wikiScrollKey } from "./lib/wiki-catalog"
import { homeMeta } from "./lib/seo/page-meta"
import { buildPath, legacyBuildTarget } from "./lib/build-address"
import { usePageHead } from "./lib/seo/use-page-head"
import { TooltipProvider } from "@aov/ui/components/tooltip"
import { useScrollMemory } from "./lib/use-scroll-memory"
import { WikiPageFiles } from "./components/wiki-page-gone"

const TermsPage = lazy(() => import("./features/terms/terms-page").then((module) => ({ default: module.TermsPage })))
const UpdatesPage = lazy(() =>
  import("./features/updates/updates-page").then((module) => ({ default: module.UpdatesPage })),
)
const PatchDetailPage = lazy(() =>
  import("./features/updates/patch-detail-page").then((module) => ({ default: module.PatchDetailPage })),
)
const HeroDirectory = lazy(() =>
  import("./features/hero/pages/hero-directory").then((module) => ({ default: module.HeroDirectory })),
)
const HeroDetailPage = lazy(() =>
  import("./features/hero/pages/hero-detail").then((module) => ({ default: module.HeroDetailPage })),
)
const SkinDirectory = lazy(() =>
  import("./features/skins/skin-directory").then((module) => ({ default: module.SkinDirectory })),
)
const WarehousePage = lazy(() => import("./features/warehouse/warehouse-page"))
const BuildPage = lazy(() => import("./features/warehouse/build/build-page"))
const ModesPage = lazy(() => import("./features/modes/modes-page").then((module) => ({ default: module.ModesPage })))
const MapPage = lazy(() => import("./features/modes/map/map-page").then((module) => ({ default: module.MapPage })))
const ModeDetailPage = lazy(() =>
  import("./features/modes/mode-detail-page").then((module) => ({ default: module.ModeDetailPage })),
)
const VideosPage = lazy(() =>
  import("./features/videos/videos-page").then((module) => ({ default: module.VideosPage })),
)
const BattlePassPage = lazy(() =>
  import("./features/battle-pass/battle-pass-page").then((module) => ({ default: module.BattlePassPage })),
)
const AccountSettingsPage = lazy(() =>
  import("./features/account/account-settings-page").then((module) => ({ default: module.AccountSettingsPage })),
)

function HeroDetailRoute() {
  const { heroCode } = useParams()
  return (
    <Suspense fallback={<HeroDetailLoading heroCode={heroCode} />}>
      <HeroDetailPage />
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
      <WarehousePage />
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
  const { pathname } = useLocation()
  useScrollMemory(wikiScrollKey(pathname))

  return (
    <>
      <a
        className="fixed -top-25 left-4 z-100 rounded-[4px] bg-primary px-4 py-2.5 text-primary-foreground focus:top-2.5"
        href="#main"
      >
        {wikiText(locale, "Đến nội dung chính", "Skip to content")}
      </a>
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
                  <AccountSettingsPage />
                </Suspense>
              }
            />
            <Route element={<WikiLibraryLayout />}>
              <Route
                path="/hero"
                element={
                  <Suspense fallback={<HeroDirectoryLoading />}>
                    <HeroDirectory />
                  </Suspense>
                }
              />
              <Route
                path="/skins"
                element={
                  <Suspense fallback={<SkinDirectoryLoading />}>
                    <SkinDirectory />
                  </Suspense>
                }
              />
              <Route
                path="/videos"
                element={
                  <Suspense fallback={null}>
                    <VideosPage />
                  </Suspense>
                }
              />
              {["/battle-pass", "/battle-pass/:pass"].map((path) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <Suspense fallback={null}>
                      <BattlePassPage />
                    </Suspense>
                  }
                />
              ))}
              <Route path="/warehouse" element={<LegacyWarehouseRedirect />} />
              <Route
                path={`${buildPath()}/:heroCode?`}
                element={
                  <Suspense fallback={<WarehouseRouteLoading />}>
                    <BuildPage />
                  </Suspense>
                }
              />
              <Route path="/warehouse/:tab/:entryCode?" element={<WarehouseRoute />} />
              {["/terms", "/terms/:termId"].map((path) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <Suspense fallback={null}>
                      <TermsPage />
                    </Suspense>
                  }
                />
              ))}
              <Route
                path="/modes"
                element={
                  <Suspense fallback={null}>
                    <ModesPage />
                  </Suspense>
                }
              />
              {["/modes/:code", "/modes/:code/:tab"].map((path) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <Suspense fallback={null}>
                      <ModeDetailPage />
                    </Suspense>
                  }
                />
              ))}
              {["/map", "/map/:code"].map((path) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <Suspense fallback={null}>
                      <MapPage />
                    </Suspense>
                  }
                />
              ))}
              <Route
                path="/updates"
                element={
                  <Suspense fallback={null}>
                    <UpdatesPage />
                  </Suspense>
                }
              />
              <Route
                path="/updates/:patchCode"
                element={
                  <Suspense fallback={null}>
                    <PatchDetailPage />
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
    </>
  )
}
