import { useEffect, useMemo, useRef, useState } from "react"
import { Copyright, Plus } from "lucide-react"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { Button } from "@aov/ui/components/button"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { useSession } from "@/app/auth/auth-gate"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { SplitPage, useSplit } from "@/components/split-page"
import { useUrlSearch } from "@/features/tournaments/components/use-url-search"
import { formatNumber } from "@/lib/text"
import { imageCounts, useLibraryImages, type ImageFilter } from "../api/image-library-api"
import { CreditPane } from "../components/credit/credit-pane"
import { ImageList } from "../components/library/image-list"
import { ImageUploadSheet } from "../components/library/image-upload-sheet"
import { useImagePicks } from "../components/library/use-image-picks"
import { MediaOwnersSheet } from "../components/owners/media-owners-sheet"
import { PictureDetail } from "../components/picture/picture-detail"
import { EMPTY_CREDIT, imageLink, imageTotals, nextImage, readImageFilter } from "../model/image-library"
import "./image-library-page.css"

/** Every image of the site: first the ones without a source, each beside what is known about it. */
export function ImageLibraryPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const from = useLocation().state as { fromList?: boolean } | null
  const writable = !!useSession().actor?.capabilities.includes("media:write")
  const { root, split, fits } = useSplit()
  const { search, setSearch } = useUrlSearch()
  const counts = useQuery(imageCounts)

  // The page opens on what waits for a source, unless the address already looks for something.
  const [looking] = useState(() => ["q", "asset", "usage"].some((key) => params.has(key)))
  const allDone = !!counts.data && !imageTotals(counts.data, "").missing
  const { type, missing, usage, q } = readImageFilter(params, !looking && !allDone)
  const filter = useMemo<ImageFilter>(() => ({ type, missing, usage, q }), [type, missing, usage, q])
  const library = useLibraryImages(filter)
  const { images } = library
  const picks = useImagePicks(images, filter)
  const [draft, setDraft] = useState(EMPTY_CREDIT)
  const [sheet, setSheet] = useState<"upload" | "owners" | null>(null)

  const asked = params.get("asset") ?? ""
  const crediting = picks.size > 0 && (split || params.has("credit"))
  const linkOf = (asset: string) => imageLink(params, { asset, needsCredit: String(missing) }).toString()
  const go = (patch: Record<string, string>, replace = true) =>
    setParams((now) => imageLink(now, { needsCredit: String(missing), ...patch }), { replace })

  // Another filter is another list: what was chosen or open in the one before it is let go.
  const { clear } = picks
  const listKey = JSON.stringify(filter)
  const listed = useRef(listKey)
  useEffect(() => {
    if (listed.current === listKey) return
    listed.current = listKey
    clear()
  }, [listKey, clear])

  // Beside the list there is always an image to read: the first one, until another is chosen.
  const first = library.pages.isPlaceholderData ? undefined : images[0]?.id
  useEffect(() => {
    if (asked || !first || !fits()) return
    setParams((now) => imageLink(now, { asset: first, needsCredit: String(missing) }), { replace: true })
  }, [asked, first, fits, missing, setParams])

  const back = () => (from?.fromList ? void navigate(-1) : go({ asset: "", credit: "" }))
  /** What was credited leaves the list, so the work goes on with the image after it. */
  const [byKeys, setByKeys] = useState("")
  const goOn = (saved: ReadonlySet<string>) => {
    const next = nextImage(images, saved)
    picks.drop(saved)
    setByKeys(next?.id ?? "")
    if (split || !crediting) go({ asset: next?.id ?? "", credit: "" })
    else back()
  }

  return (
    <SplitPage
      root={root}
      split={split}
      title="Ảnh và tệp"
      within="/files"
      wideList
      actions={
        <PageActionsMenu label="Thêm ảnh và chủ sở hữu">
          {writable && (
            <DropdownMenuItem onSelect={() => setSheet("upload")}>
              <Plus /> Thêm ảnh
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setSheet("owners")}>
            <Copyright /> Chủ sở hữu ảnh
          </DropdownMenuItem>
        </PageActionsMenu>
      }
      listLabel="Thư viện ảnh"
      list={
        <>
          <ImageList
            library={library}
            filter={filter}
            search={search}
            onSearch={setSearch}
            onFilter={(patch) => go({ asset: "", ...patch })}
            picks={picks}
            writable={writable}
            open={asked}
            beside={split}
            linkOf={linkOf}
          />
          {!split && picks.size > 0 && (
            <div className="ilp-bar" role="region" aria-label="Ảnh đã chọn">
              <Button type="button" className="flex-1" onClick={() => go({ credit: "true" }, false)}>
                Ghi nguồn {formatNumber(picks.size)} ảnh
              </Button>
              <Button type="button" variant="ghost" onClick={picks.clear}>
                Thôi chọn
              </Button>
            </div>
          )}
        </>
      }
      open={!!asked || crediting}
    >
      {crediting ? (
        <CreditPane
          images={picks.images}
          draft={draft}
          onDraft={setDraft}
          onSaved={goOn}
          onClear={() => {
            picks.clear()
            if (!split) back()
          }}
          onBack={() => void navigate(-1)}
        />
      ) : (
        asked && (
          <PictureDetail
            key={asked}
            assetId={asked}
            listed={images.find((image) => image.id === asked)}
            credit={[draft, setDraft]}
            takeFocus={byKeys === asked}
            onBack={back}
            onCredited={goOn}
            onDeleted={(id) => go({ asset: nextImage(images, new Set([id]))?.id ?? "" })}
          />
        )
      )}
      {sheet === "owners" && <MediaOwnersSheet writable={writable} onClose={() => setSheet(null)} />}
      {sheet === "upload" && (
        <ImageUploadSheet
          onClose={() => setSheet(null)}
          onAdded={(asset) => {
            setSheet(null)
            go({ asset, needsCredit: "false" }, split)
          }}
        />
      )}
    </SplitPage>
  )
}
