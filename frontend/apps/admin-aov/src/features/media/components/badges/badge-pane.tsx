import { ArrowLeft, Pencil } from "lucide-react"
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { backendRequest } from "@/app/auth/session"
import { NativeSelect } from "@/components/native-select"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { HeroAsset } from "@/features/publishing/components/editing/hero-asset"
import { badgeGroupLabel, createSkinBadgeGroupsApi, type BadgeGroup } from "../../api/skin-badge-groups-api"
import { badgeKeys, createSkinBadgesApi, type SkinBadgeRecord } from "../../api/skin-badges-api"
import { SkinBadgeArtwork } from "./skin-badge-artwork"
import { badgeKindLabels } from "./skin-badge-editor"
import "./badge-pane.css"

const api = createSkinBadgesApi(backendRequest)
const groupsApi = createSkinBadgeGroupsApi(backendRequest)

/** One badge: its mark and names, the group it is in, and every skin that wears it. */
export function BadgePane({
  badge,
  groups,
  rulesetId,
  locale,
  writable,
  onEdit,
  onBack,
}: {
  badge: SkinBadgeRecord
  groups: readonly BadgeGroup[]
  rulesetId: string
  locale: string
  writable: boolean
  onEdit: () => void
  onBack: () => void
}) {
  const client = useQueryClient()
  const name = badge.displayName || badge.code
  const move = useMutation({
    mutationFn: (groupId: string | null) => groupsApi.moveBadge(badge, groupId),
    onSuccess: () => client.invalidateQueries({ queryKey: badgeKeys.all }),
    meta: { successMessage: `Đã chuyển nhóm của ${name}.` },
  })
  const skins = useInfiniteQuery({
    queryKey: badgeKeys.skins(badge.id, rulesetId, locale),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => api.skins(badge.id, rulesetId, locale, pageParam, signal),
    getNextPageParam: nextPageOf,
    staleTime: 60_000,
  })
  const worn = skins.data?.pages.flatMap((page) => page.items) ?? []
  return (
    <article className="bdp" aria-label={name}>
      <header className="bdp-head">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          data-way-back
          aria-label="Về danh sách"
          title="Về danh sách"
          onClick={onBack}
        >
          <ArrowLeft />
        </Button>
        <SkinBadgeArtwork badge={badge} locale={locale} />
        <h2 className="type-section-title min-w-0 flex-1 break-words">{name}</h2>
        {writable && (
          <Button type="button" variant="outline" size="sm" onClick={onEdit}>
            <Pencil /> Sửa
          </Button>
        )}
      </header>
      <MetaFacts
        look="chips"
        facts={[
          badge.kind !== "UNKNOWN" && { key: "kind", value: badgeKindLabels[badge.kind] },
          { key: "languages", value: `${badge.translations.length} ngôn ngữ` },
          badge.fallbackApplied &&
            !!badge.actualLocale && { key: "fallback", value: `Đang dùng tên ${badge.actualLocale}`, tone: "warn" },
        ]}
      />
      <label className="grid gap-1.5">
        <span className="type-label">Nhóm</span>
        <NativeSelect
          value={move.isPending ? (move.variables ?? "") : (badge.groupId ?? "")}
          disabled={!writable || move.isPending}
          onChange={(event) => move.mutate(event.target.value || null)}
        >
          <option value="">Chưa phân nhóm</option>
          {groups.map((group) => (
            <option key={group.id} value={group.id!}>
              {badgeGroupLabel(group)}
            </option>
          ))}
        </NativeSelect>
      </label>
      <section aria-label="Trang phục đang dùng" className="grid gap-2">
        <h3 className="type-label">Trang phục đang dùng</h3>
        {skins.isPending ? (
          <LoadingState />
        ) : skins.isError ? (
          <ErrorState error={skins.error} onRetry={() => void skins.refetch()} />
        ) : (
          !worn.length && <EmptyState>Chưa trang phục nào dùng.</EmptyState>
        )}
        <ul className="bdp-skins">
          {worn.map((skin) => (
            <li key={`${skin.revisionId}:${skin.skinKey}`}>
              <Link to={`/hero/${skin.heroId}?tab=skins&skin=${encodeURIComponent(skin.skinKey)}`} className="bdp-skin">
                <HeroAsset id={skin.artAssetId} alt="" className="bdp-art" />
                <span className="type-label block truncate">{skin.skinName}</span>
                <span className="type-meta block truncate">{skin.heroName}</span>
              </Link>
            </li>
          ))}
        </ul>
        <InfiniteScroll query={skins} label="Đang tải thêm trang phục" />
      </section>
    </article>
  )
}
