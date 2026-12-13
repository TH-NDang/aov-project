import { useEffect, useMemo, useRef, useState } from "react"
import { Eye, EyeOff, Loader2, Music2, Plus, ScanText, UserRound, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useContentTop } from "@aov/ui/hooks/use-content-top"
import {
  isLibraryCategory,
  LIBRARY_CATEGORIES,
  libraryCategoryName,
  libraryWatchUrl,
  type LibraryCategory,
  type LibraryChannelKind,
  type LibraryForm,
  type LibraryStatus,
} from "@aov/ui/lib/video-library"
import { confirmAction } from "@/components/confirm-dialog"
import { NativeSelect } from "@/components/native-select"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { Page, PageHeader } from "@/components/page-header"
import { SearchField } from "@/components/search-field"
import { useSearchParam } from "@/hooks/use-search-param"
import { pickable, usePublicHeroes, type PublicHero } from "@/lib/public-heroes"
import { formatNumber } from "@/lib/text"
import { VideoPlayerDialog } from "@/features/videos/video-player-dialog"
import { VideoFormDialog } from "@/features/videos/video-form-dialog"
import { useVideoSubjects } from "@/features/videos/use-video-actions"
import { capabilityFor } from "@/features/videos/video-model"
import { useSession } from "@/app/auth/auth-gate"
import { AddChannelDialog } from "./add-channel-dialog"
import { ChannelCard } from "./channel-card"
import { ChannelVideoRow } from "./channel-video-row"
import type { ChannelVideo, ChannelVideoFilter } from "./channel-videos-api"
import { CHANNEL_KINDS, FORM_NAMES, KIND_NAMES, STATUS_NAMES } from "./channel-videos-model"
import { HeroFace, HeroPicker } from "./hero-picker"
import {
  useChannelVideoAccess,
  useChannelVideoActions,
  useChannelVideos,
  useLibraryChannels,
} from "./use-channel-videos"
import "./channel-videos-page.css"

const ALL = "ALL"
const FORMS: LibraryForm[] = ["VIDEO", "SHORT", "LIVE"]
const STATUSES: LibraryStatus[] = ["PUBLISHED", "HIDDEN", "DRAFT"]
const NO_IDS: ReadonlySet<string> = new Set()
const NO_HEROES: PublicHero[] = []

const byName = (heroes: PublicHero[]) => [...heroes].sort((a, b) => a.name.localeCompare(b.name, "vi"))

/**
 * The videos and Shorts of the channels the Wiki reads by itself: the official ones (ADR-047) and creators whose tips
 * on heroes wait here as drafts (ADR-057). Editors fix what the titles were read as, show or hide what belongs, and
 * decide which channels are read.
 */
export function ChannelVideosPage() {
  // Filters live in the URL, so a reload or a shared link keeps them.
  const [formParam, setForm] = useSearchParam("form", ALL)
  const [statusParam, setStatus] = useSearchParam("status", ALL)
  const [categoryParam, setCategory] = useSearchParam("category", ALL)
  const [heroId, setHeroId] = useSearchParam("hero")
  const [untaggedParam, setUntagged] = useSearchParam("untagged")
  const [channel, setChannel] = useSearchParam("channel")
  const [kindParam, setKind] = useSearchParam("kind", ALL)
  const [query, setQuery] = useSearchParam("q")
  const [search, setSearch] = useState(query)
  const form = (FORMS as string[]).includes(formParam) ? (formParam as LibraryForm) : undefined
  const status = (STATUSES as string[]).includes(statusParam) ? (statusParam as LibraryStatus) : undefined
  const category = isLibraryCategory(categoryParam) ? categoryParam : undefined
  const untagged = untaggedParam === "1"
  const kind = (CHANNEL_KINDS as string[]).includes(kindParam) ? (kindParam as LibraryChannelKind) : undefined

  useEffect(() => {
    if (search.trim() === query) return
    const timer = setTimeout(() => setQuery(search.trim()), 250)
    return () => clearTimeout(timer)
  }, [search, query, setQuery])

  const filter: ChannelVideoFilter = {
    form,
    status,
    category,
    heroId: untagged ? undefined : heroId || undefined,
    untagged,
    channel: channel || undefined,
    kind,
    q: query || undefined,
  }
  const filterKey = JSON.stringify(filter)
  // The channels stay pinned beside the videos on a wide screen, so another choice opens the videos at their top.
  const videoPane = useRef<HTMLElement>(null)
  useContentTop(videoPane, JSON.stringify({ ...filter, q: undefined }))
  const { canEdit, canPublish } = useChannelVideoAccess()
  const list = useChannelVideos(filter)
  const channels = useLibraryChannels()
  const heroList = usePublicHeroes(byName)
  const all = heroList.data ?? NO_HEROES
  // Tags name any hero, the one holding forms included; a hero with forms is tagged as one of its forms (ADR-024).
  const heroes = useMemo(() => pickable(all), [all])
  const heroesById = useMemo(() => new Map(all.map((hero) => [hero.id, hero])), [all])
  const actions = useChannelVideoActions()
  const [adding, setAdding] = useState(false)
  // TikTok has no reading of its own: an editor pastes a tip's link as a hero video of the Wiki (ADR-057).
  const [addingTikTok, setAddingTikTok] = useState(false)
  const canAddTikTok = !!useSession().actor?.capabilities.includes(capabilityFor("HERO", "write"))
  const subjects = useVideoSubjects(canAddTikTok)
  const heroSubjects = useMemo(
    () => (subjects.data ?? []).filter((subject) => subject.kind === "HERO"),
    [subjects.data],
  )
  const [preview, setPreview] = useState<ChannelVideo | null>(null)
  // A selection belongs to the list it was made in; another filter starts with none.
  const [selection, setSelection] = useState<{ key: string; ids: ReadonlySet<string> }>({ key: "", ids: NO_IDS })
  const selected = selection.key === filterKey ? selection.ids : NO_IDS
  const videos = list.data?.pages.flatMap((page) => page.items) ?? []
  const total = list.data?.pages[0]?.totalElements
  const chosenHero = heroId ? heroesById.get(heroId) : undefined
  const chosenChannel = channels.data?.find((item) => item.channelId === channel)
  const shownChannels = channels.data?.filter((item) => !kind || item.kind === kind)
  const lives = (chosenChannel ? [chosenChannel] : shownChannels)?.reduce((sum, item) => sum + item.counts.lives, 0)
  const kindCount = (option: LibraryChannelKind) => channels.data?.filter((item) => item.kind === option).length
  const chooseKind = (option: LibraryChannelKind | undefined) => {
    setKind(option ?? ALL)
    // A channel of the other kind would leave the list empty.
    if (option && chosenChannel && chosenChannel.kind !== option) setChannel(null)
  }
  const editing = actions.update.isPending ? actions.update.variables?.video.id : undefined

  const select = (ids: Iterable<string>, on: boolean) => {
    const next = new Set(selected)
    for (const id of ids) {
      if (on) next.add(id)
      else next.delete(id)
    }
    setSelection({ key: filterKey, ids: next })
  }
  const clearSelection = () => setSelection({ key: filterKey, ids: NO_IDS })
  const applyBulk = async (edit: { status?: LibraryStatus; category?: LibraryCategory }) => {
    const ids = [...selected]
    if (
      edit.status === "HIDDEN" &&
      !(await confirmAction({
        title: `Ẩn ${formatNumber(ids.length)} video khỏi Wiki?`,
        description: "Video vẫn ở đây và hiện lại được bất cứ lúc nào.",
        confirmLabel: "Ẩn",
      }))
    )
      return
    actions.bulk.mutate({ ids, edit }, { onSuccess: clearSelection })
  }

  return (
    <Page>
      <PageHeader
        title="Kênh video"
        description="Kênh chính thức lên Wiki ngay, mẹo của nhà sáng tạo chờ duyệt."
        search={
          <SearchField
            placement="header"
            label="Tìm theo tiêu đề hoặc mã video"
            placeholder="Tìm tiêu đề, mã video…"
            value={search}
            onChange={setSearch}
          />
        }
        actions={
          (canPublish || canAddTikTok) && (
            <PageActionsMenu label="Thao tác với kênh">
              {canPublish && (
                <DropdownMenuItem onSelect={() => setAdding(true)}>
                  <Plus className="size-4" /> Thêm kênh
                </DropdownMenuItem>
              )}
              {canAddTikTok && (
                <DropdownMenuItem disabled={!heroSubjects.length} onSelect={() => setAddingTikTok(true)}>
                  <Music2 className="size-4" /> Thêm video TikTok
                </DropdownMenuItem>
              )}
              {canPublish && (
                <DropdownMenuItem disabled={actions.retag.isPending} onSelect={() => actions.retag.mutate()}>
                  {actions.retag.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <ScanText className="size-4" />
                  )}
                  Đọc lại tiêu đề
                </DropdownMenuItem>
              )}
            </PageActionsMenu>
          )
        }
      />

      {(actions.error || list.isLoadingError || channels.isError) && (
        <p role="alert" className="rounded-lg border border-destructive/30 p-3 type-body text-destructive">
          {actions.error ?? "Không đọc được thư viện video. Tải lại trang."}
        </p>
      )}

      <div className="cv-layout">
        <section className="cv-layout-channels" aria-labelledby="cv-channels-title">
          <div className="cv-channels-head">
            <h2 id="cv-channels-title" className="type-section-title">
              Kênh
            </h2>
            <FilterTabs label="Nguồn">
              <FilterTab active={!kind} onClick={() => chooseKind(undefined)}>
                Tất cả
              </FilterTab>
              {CHANNEL_KINDS.map((option) => (
                <FilterTab
                  key={option}
                  active={kind === option}
                  count={kindCount(option)}
                  onClick={() => chooseKind(option)}
                >
                  {KIND_NAMES[option]}
                </FilterTab>
              ))}
            </FilterTabs>
          </div>
          {channels.isPending && <p className="type-meta">Đang tải kênh…</p>}
          {kind === "CREATOR" && channels.isSuccess && !shownChannels?.length && (
            <p className="type-meta">Chưa có kênh nhà sáng tạo. Thêm ở nút thao tác trên cùng.</p>
          )}
          <ul className="cv-channels">
            {shownChannels?.map((item) => (
              <ChannelCard
                key={item.id}
                channel={item}
                canPublish={canPublish}
                filtering={channel === item.channelId}
                syncing={actions.sync.isPending && actions.sync.variables?.id === item.id}
                onFilter={() => setChannel(channel === item.channelId ? null : item.channelId)}
                onSync={() => actions.sync.mutate(item)}
                onChange={(edit) => actions.setChannel.mutate({ channel: item, edit })}
              />
            ))}
          </ul>
        </section>

        <section ref={videoPane} className="cv-layout-videos" aria-label="Video">
          <div className="cv-filters">
            <FilterTabs label="Dạng">
              <FilterTab active={!form} onClick={() => setForm(ALL)}>
                Tất cả
              </FilterTab>
              {FORMS.map((option) => (
                <FilterTab
                  key={option}
                  active={form === option}
                  count={option === "LIVE" ? lives : undefined}
                  onClick={() => setForm(option)}
                >
                  {FORM_NAMES[option]}
                </FilterTab>
              ))}
            </FilterTabs>
            <div className="cv-filters-row">
              <NativeSelect
                aria-label="Trạng thái"
                value={status ?? ALL}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value={ALL}>Mọi trạng thái</option>
                {STATUSES.map((option) => (
                  <option key={option} value={option}>
                    {STATUS_NAMES[option]}
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label="Loại video"
                value={category ?? ALL}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option value={ALL}>Mọi loại</option>
                {LIBRARY_CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {libraryCategoryName(option, "vi-VN")}
                  </option>
                ))}
              </NativeSelect>
              {heroId && !untagged ? (
                <Button type="button" variant="secondary" title="Bỏ lọc tướng" onClick={() => setHeroId(null)}>
                  <HeroFace hero={chosenHero} />
                  {chosenHero?.name ?? "Tướng đã chọn"}
                  <X className="size-4" />
                </Button>
              ) : (
                <HeroPicker
                  heroes={heroes}
                  selected={[]}
                  single
                  onToggle={(hero) => {
                    setUntagged(null)
                    setHeroId(hero.id)
                  }}
                >
                  <Button type="button" variant="outline">
                    <UserRound className="size-4" /> Theo tướng
                  </Button>
                </HeroPicker>
              )}
              <Button
                type="button"
                variant={untagged ? "secondary" : "outline"}
                aria-pressed={untagged}
                onClick={() => setUntagged(untagged ? null : "1")}
              >
                Chưa gắn tướng
              </Button>
              {chosenChannel && (
                <Button type="button" variant="secondary" title="Bỏ lọc kênh" onClick={() => setChannel(null)}>
                  {chosenChannel.title}
                  <X className="size-4" />
                </Button>
              )}
              {total !== undefined && <p className="type-meta ml-auto">{formatNumber(total)} video</p>}
            </div>
          </div>

          {list.isPending && <p className="type-meta">Đang tải video…</p>}
          {list.isSuccess && !videos.length && (
            <p className="rounded-lg border border-dashed p-8 text-center type-body">
              {query || status || category || heroId || untagged || channel || kind
                ? "Không có video khớp bộ lọc."
                : "Chưa có video. Lần đọc đầu chạy vài phút sau khi máy chủ khởi động."}
            </p>
          )}

          <ul className="cv-videos">
            {videos.map((video) => (
              <ChannelVideoRow
                key={video.id}
                video={video}
                heroes={heroes}
                heroesById={heroesById}
                canEdit={canEdit}
                canPublish={canPublish}
                selected={selected.has(video.id)}
                busy={editing === video.id}
                onSelect={(on) => select([video.id], on)}
                onEdit={(edit) => actions.update.mutate({ video, edit })}
                onPreview={() => setPreview(video)}
              />
            ))}
          </ul>
          <InfiniteScroll query={list} label="Đang tải thêm video" />
        </section>
      </div>

      {selected.size > 0 && (
        <div className="cv-bulk" role="region" aria-label="Video đã chọn">
          <p className="type-label">{formatNumber(selected.size)} đã chọn</p>
          {selected.size < videos.length && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() =>
                select(
                  videos.map((video) => video.id),
                  true,
                )
              }
            >
              Chọn cả {formatNumber(videos.length)}
            </Button>
          )}
          <div className="cv-bulk-actions">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={actions.bulk.isPending}
              onClick={() => void applyBulk({ status: "PUBLISHED" })}
            >
              <Eye className="size-4" /> Hiện
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={actions.bulk.isPending}
              onClick={() => void applyBulk({ status: "HIDDEN" })}
            >
              <EyeOff className="size-4" /> Ẩn
            </Button>
            <NativeSelect
              aria-label="Đổi loại các video đã chọn"
              className="h-8"
              value=""
              disabled={actions.bulk.isPending}
              onChange={(event) => {
                const next = event.target.value
                if (isLibraryCategory(next)) void applyBulk({ category: next })
              }}
            >
              <option value="" disabled>
                Đổi loại…
              </option>
              {LIBRARY_CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {libraryCategoryName(option, "vi-VN")}
                </option>
              ))}
            </NativeSelect>
            <Button type="button" size="icon-sm" variant="ghost" aria-label="Bỏ chọn" onClick={clearSelection}>
              <X className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <VideoPlayerDialog
        video={
          preview && {
            url: libraryWatchUrl({ id: preview.youtubeId, form: preview.form === "SHORT" ? "SHORT" : "VIDEO" }),
            provider: "YOUTUBE",
            providerVideoId: preview.youtubeId,
            startSeconds: 0,
          }
        }
        title={preview?.title ?? ""}
        onClose={() => setPreview(null)}
      />
      <AddChannelDialog open={adding} onClose={() => setAdding(false)} />
      <VideoFormDialog
        open={addingTikTok}
        video={null}
        subjects={heroSubjects}
        initialSubject={null}
        onClose={() => setAddingTikTok(false)}
        showHero
        tikTok
      />
    </Page>
  )
}
