import { useCallback, useMemo, useRef, useState } from "react"
import { useInfiniteQuery } from "@tanstack/react-query"
import { LoaderCircle, RefreshCw } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { backendRequest } from "@/app/auth/session"
import { NativeSelect } from "@/components/native-select"
import { Page, PageHeader } from "@/components/page-header"
import { SearchField } from "@/components/search-field"
import { useCollapseScrollAnchor } from "@/hooks/use-collapse-scroll-anchor"
import { errorMessage } from "@/lib/api/errors"
import { hasRulesetChoice } from "@/lib/default-ruleset"
import type { Request } from "@/lib/api/publishing-api"
import type { MediaRole } from "@/lib/hero-types"
import { FileTabs } from "../../files/file-tabs"
import { useContentLocale } from "../../publishing/api/publication-overview"
import { characterImageKeys, createCharacterImageApi, type CharacterImageEntry } from "../api/character-image-api"
import { useImageContext } from "../components/characters/character-image-context"
import { CharacterImageDetail } from "../components/characters/character-image-detail"
import { HeroImageCard, type OpenHeroImage } from "../components/characters/hero-image-card"
import type { HeroImageRow } from "../model/hero-image-rows"

/**
 * File management part for hero images: every hero with its head, portrait and cover in one row, and its skins'
 * portraits and covers when opened. It replaced the separate image workspace and its three role tabs.
 */
export function HeroImagesPage({ request = backendRequest }: { request?: Request }) {
  const context = useImageContext(request)
  const locale = useContentLocale()
  const api = useMemo(() => createCharacterImageApi(request), [request])
  const [opened, setOpened] = useState<Record<string, boolean>>({})
  const list = useRef<HTMLUListElement>(null)
  const preserveCollapse = useCollapseScrollAnchor(list, opened)
  const [selected, setSelected] = useState<{ row: HeroImageRow; entry: CharacterImageEntry; role: MediaRole } | null>(
    null,
  )
  const open = useCallback<OpenHeroImage>((row, entry, role) => setSelected({ row, entry, role }), [])
  const images = useInfiniteQuery({
    queryKey: characterImageKeys.heroRows(context.rulesetId, locale, context.q),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => api.heroRows(context.rulesetId, locale, context.q, pageParam, signal),
    enabled: !!context.rulesetId,
    getNextPageParam: nextPageOf,
  })
  const rows = useMemo(() => images.data?.pages.flatMap((page) => page.items) ?? [], [images.data])
  const total = images.data?.pages[0]?.totalElements ?? 0
  // A search narrows the list to a few heroes, so they open at once.
  const isOpen = (heroId: string) => opened[heroId] ?? !!context.q
  return (
    <Page>
      <PageHeader
        title="Quản lý tệp"
        search={
          <SearchField
            placement="header"
            label="Tìm tướng"
            placeholder="Tìm tướng…"
            shortcut
            value={context.search}
            onChange={context.setSearch}
          />
        }
        actions={
          <Button
            variant="outline"
            size="icon"
            aria-label="Làm mới ảnh tướng"
            disabled={images.isFetching}
            onClick={() => void images.refetch()}
          >
            <RefreshCw aria-hidden className={images.isFetching ? "motion-safe:animate-spin" : undefined} />
          </Button>
        }
      >
        <FileTabs current="heroes" />
      </PageHeader>
      <div className="flex flex-wrap items-center gap-2">
        {hasRulesetChoice(context.rulesets.data) && (
          <NativeSelect
            aria-label="Bộ quy tắc"
            className="max-w-52"
            value={context.rulesetId}
            disabled={context.rulesets.isPending}
            onChange={(event) => context.setRuleset(event.target.value)}
          >
            {context.rulesets.data?.map((rule) => (
              <option key={rule.id} value={rule.id}>
                {rule.code}
              </option>
            ))}
          </NativeSelect>
        )}
        <p role="status" className="type-meta tabular-nums">
          {images.isPending && context.rulesetId ? "Đang tải ảnh…" : `${rows.length} / ${total} tướng`}
        </p>
      </div>
      {(images.isLoadingError || context.rulesets.isError) && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/30 p-3">
          <p className="type-body text-destructive">{errorMessage(images.error ?? context.rulesets.error)}</p>
          <Button variant="outline" size="sm" onClick={() => void images.refetch()}>
            Thử tải lại
          </Button>
        </div>
      )}
      <ul ref={list} aria-label="Ảnh theo tướng" className="grid gap-3">
        {rows.map((row) => (
          <HeroImageCard
            key={row.group.heroId}
            row={row}
            expanded={isOpen(row.group.heroId)}
            locale={locale}
            request={request}
            onOpen={open}
            onToggle={(header) => {
              const wasOpen = isOpen(row.group.heroId)
              if (wasOpen) preserveCollapse(header)
              setOpened((current) => ({ ...current, [row.group.heroId]: !wasOpen }))
            }}
          />
        ))}
      </ul>
      {images.isPending && !!context.rulesetId && (
        <p role="status" className="flex items-center justify-center gap-2 p-8 type-body text-muted-foreground">
          <LoaderCircle aria-hidden className="size-4 animate-spin" />
          Đang tải ảnh…
        </p>
      )}
      {!images.isPending && !images.isLoadingError && !rows.length && (
        <p className="rounded-xl border border-dashed p-8 text-center type-body text-muted-foreground">
          {context.rulesetId
            ? context.q
              ? "Không có tướng phù hợp."
              : "Chưa có tướng trong bộ quy tắc này."
            : "Tạo bộ quy tắc và nhập tướng để quản lý ảnh."}
        </p>
      )}
      <InfiniteScroll query={images} enabled={!selected} label="Đang tải thêm tướng…" />
      {selected && (
        <CharacterImageDetail
          key={`${selected.row.group.revision.id}:${selected.entry.ownerType}:${selected.entry.skinKey}:${selected.entry.assetId}:${selected.role}`}
          role={selected.role}
          selected={{ group: selected.row.group, entry: selected.entry }}
          request={request}
          onClose={() => setSelected(null)}
        />
      )}
    </Page>
  )
}
