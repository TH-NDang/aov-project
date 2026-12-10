import { lazy, Suspense } from "react"
import { useSearchParams } from "react-router"
import { ImageManagementPage } from "../media/pages/image-management-page"
import { readFileTab } from "./file-tabs"

const HeroImagesPage = lazy(() =>
  import("../media/pages/hero-images-page").then((module) => ({ default: module.HeroImagesPage })),
)
const BadgesPage = lazy(() => import("../media/pages/badges-page").then((module) => ({ default: module.BadgesPage })))
const SourceFilesPage = lazy(() =>
  import("./source-files-page").then((module) => ({ default: module.SourceFilesPage })),
)
const R2UsagePage = lazy(() => import("./r2-usage-page").then((module) => ({ default: module.R2UsagePage })))

const parts = { heroes: HeroImagesPage, badges: BadgesPage, sources: SourceFilesPage, storage: R2UsagePage }

/**
 * One entry point for every file of the project: public images, hero and skin images by hero, skin tier badges,
 * private source files and R2 usage.
 */
export function FileManagementPage() {
  const [params] = useSearchParams()
  const tab = readFileTab(params)
  if (tab === "images") return <ImageManagementPage />
  const Part = parts[tab]
  return (
    <Suspense
      fallback={
        <p role="status" className="p-6 type-body text-muted-foreground">
          Đang tải nội dung…
        </p>
      }
    >
      <Part />
    </Suspense>
  )
}
