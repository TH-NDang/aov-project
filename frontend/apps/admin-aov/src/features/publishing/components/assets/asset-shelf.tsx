import { useInfiniteQuery } from "@tanstack/react-query"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { cn } from "@aov/ui/lib/utils"
import { backendRequest } from "@/app/auth/session"
import { errorMessage } from "@/lib/api/errors"
import { createPublishingApi } from "@/lib/api/publishing-api"
import { mediaKeys } from "@/features/media/api/media-cache"

const api = createPublishingApi(backendRequest)

/** The pictures of one kind that are already in the library; a click picks one. */
export function AssetShelf({
  semanticType,
  value,
  shape,
  onPick,
}: {
  semanticType: string
  value: string | null
  shape: string
  onPick: (assetId: string) => void
}) {
  const assets = useInfiniteQuery({
    queryKey: mediaKeys.list("picker", semanticType),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api.assets(semanticType, pageParam),
    getNextPageParam: nextPageOf,
  })
  const usable = assets.data?.pages
    .flatMap((page) => page.items)
    .filter((asset) => asset.state === "ACTIVE" && asset.currentVersionId)
  return (
    <div className="max-h-80 overflow-y-auto">
      {assets.isPending && (
        <p role="status" className="type-meta">
          Đang tải ảnh…
        </p>
      )}
      {assets.isError && (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(assets.error)}
        </p>
      )}
      {usable?.length === 0 && !assets.hasNextPage && <p className="type-meta">Kho chưa có ảnh loại này.</p>}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] gap-2 p-0.5">
        {usable?.map((asset) => (
          <button
            type="button"
            key={asset.id}
            aria-label={`Chọn ảnh ${asset.id}`}
            aria-pressed={value === asset.id}
            className={cn("overflow-hidden border p-1", shape, value === asset.id && "border-(--aov-accent)")}
            onClick={() => onPick(asset.id)}
          >
            {asset.currentUrl && (
              <img
                className={cn("aspect-square w-full object-cover", shape)}
                src={asset.currentUrl}
                alt=""
                loading="lazy"
              />
            )}
          </button>
        ))}
      </div>
      <InfiniteScroll query={assets} label="Đang tải thêm ảnh" />
    </div>
  )
}
