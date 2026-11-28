import { useDeferredValue, useState } from "react"
import { useInfiniteQuery } from "@tanstack/react-query"
import type { PageSlice } from "@aov/community-contracts"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@aov/ui/components/public-overlay"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { wikiPublicRequest } from "../../lib/stream-api"
import { StreamIcon } from "../stream-icon"
import { useStreamLocale } from "../stream-locale"
import "./cover-picker.css"

type Picture = { assetId: string; currentVersion: { url: string } | null } | null
type SkinEntry = { skinKey: string; name: string; heroName: string; art: Picture }
type SkinCatalog = { page: PageSlice<SkinEntry> }

/** A skin art chosen as the cover, with the address to show it before the profile is saved. */
export type CoverChoice = { assetId: string; url: string }

/**
 * The Wiki's skin art to choose a cover from (ADR-039), in a sheet on a phone and a panel on a computer: a search by
 * skin or hero name, then the pictures in two columns, more as the reader scrolls. Choosing one closes the sheet; the
 * profile form saves it with the rest.
 */
export function CoverPicker({
  open,
  chosen,
  onChoose,
  onClose,
}: {
  open: boolean
  chosen: string | null
  onChoose: (choice: CoverChoice) => void
  onClose: () => void
}) {
  const { text, languageTag } = useStreamLocale()
  const [q, setQ] = useState("")
  const search = useDeferredValue(q.trim())
  const skins = useInfiniteQuery({
    queryKey: ["cover-skins", search, languageTag],
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const query = new URLSearchParams({ q: search, page: String(pageParam), size: "24", locale: languageTag })
      return (await wikiPublicRequest<SkinCatalog>(`/skins?${query}`, { signal })).page
    },
    getNextPageParam: nextPageOf,
    enabled: open,
    staleTime: 5 * 60_000,
  })
  const items = (skins.data?.pages.flatMap((page) => page.items) ?? []).filter((skin) => skin.art?.currentVersion)
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="cover-picker" showCloseButton={false} aria-describedby={undefined}>
        <div className="cover-picker-head">
          <DialogTitle className="cover-picker-title">{text("Chọn ảnh bìa", "Choose a cover")}</DialogTitle>
          <DialogClose asChild>
            <button type="button" className="hub-icon-button" aria-label={text("Đóng", "Close")}>
              <StreamIcon name="close" size={18} />
            </button>
          </DialogClose>
        </div>
        <label className="cover-picker-search">
          <StreamIcon name="search" size={16} />
          <input
            type="search"
            value={q}
            placeholder={text("Tìm trang phục hoặc tướng", "Search skins or heroes")}
            aria-label={text("Tìm ảnh bìa", "Search covers")}
            onChange={(event) => setQ(event.target.value)}
          />
        </label>
        <div className="cover-picker-body">
          {skins.isPending ? (
            <div
              className="hub-skeleton cover-picker-skeleton"
              role="status"
              aria-label={text("Đang tải", "Loading")}
            />
          ) : skins.isLoadingError ? (
            <div className="cp-error" role="alert">
              <p>{text("Chưa tải được ảnh trang phục.", "The skin pictures could not be loaded.")}</p>
              <button type="button" className="cp-button" onClick={() => void skins.refetch()}>
                {text("Thử lại", "Retry")}
              </button>
            </div>
          ) : !items.length ? (
            <p className="cover-picker-empty">{text("Không có ảnh nào khớp.", "No picture matches.")}</p>
          ) : (
            <ul className="cover-picker-grid">
              {items.map((skin) => {
                const art = skin.art!
                const url = art.currentVersion!.url
                return (
                  <li key={skin.skinKey}>
                    <button
                      type="button"
                      aria-pressed={chosen === art.assetId}
                      onClick={() => onChoose({ assetId: art.assetId, url })}
                    >
                      <img src={url} alt="" loading="lazy" />
                      <span className="cover-picker-name">{skin.name}</span>
                      <span className="cover-picker-hero">{skin.heroName}</span>
                    </button>
                  </li>
                )
              })}
              <InfiniteScroll query={skins} label={text("Đang tải thêm", "Loading more")} />
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
