import { useEffect, useMemo, type ReactNode } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { useSession } from "@/app/auth/auth-gate"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { SplitPage, useSplit } from "@/components/split-page"
import { useUrlSearch } from "@/features/tournaments/components/use-url-search"
import { headsByCode, usePublicHeroes } from "@/lib/public-heroes"
import { BuildHeroes } from "./build-heroes"
import type { BuildHero, CaptureDetail, CaptureSummary } from "./builds-api"
import { heroRows, openBuilds } from "./builds-model"
import { CaptureTools } from "./capture-tools"
import { HeroBuilds } from "./hero-builds"
import { useBuildPictures } from "./use-build-pictures"
import { useBuildCapture, useBuildCaptures } from "./use-builds"

/** The game's recommended builds per hero as captured on a given day (ADR-026): the heroes, and the builds of one. */
export function BuildsPage() {
  const [params, setParams] = useSearchParams()
  const captures = useBuildCaptures()
  const list = captures.data?.items ?? []
  const asked = params.get("capture")
  const selected =
    list.find((capture) => capture.id === asked) ??
    // Asked for what waits for a review without saying where, the newest capture that has some.
    (params.get("show") === "review" ? list.find((capture) => capture.needsReviewCount > 0) : undefined) ??
    list[0] ??
    null
  const detail = useBuildCapture(selected?.id)
  const select = (id: string | null) =>
    setParams(
      (now) => {
        const next = new URLSearchParams(now)
        if (id) next.set("capture", id)
        else next.delete("capture")
        next.delete("hero")
        return next
      },
      { replace: true },
    )

  if (detail.data)
    return <Capture key={detail.data.id} capture={detail.data} captures={list} selected={selected!} onSelect={select} />
  return (
    <Frame
      tools={
        <CaptureTools
          captures={list}
          selected={selected}
          detail={undefined}
          pictures={null}
          onSelect={select}
          onHero={() => {}}
        />
      }
    >
      {captures.isError || detail.isError ? (
        <ErrorState
          className="p-6"
          error={captures.error ?? detail.error}
          onRetry={() => void (captures.isError ? captures : detail).refetch()}
        />
      ) : captures.isPending || selected ? (
        <LoadingState className="p-6" />
      ) : (
        <EmptyState className="p-6">Chưa có lần chụp nào. Bấm ⋯ để nhập một bộ ảnh đã đọc.</EmptyState>
      )}
    </Frame>
  )
}

/** The page before there is a capture to read. */
function Frame({ tools, children }: { tools: ReactNode; children: ReactNode }) {
  const { root, split } = useSplit()
  return (
    <SplitPage
      root={root}
      split={split}
      title="Tướng"
      within="/builds"
      actions={tools}
      listLabel="Tướng trong lần chụp"
      list={children}
      open={false}
    >
      {null}
    </SplitPage>
  )
}

function Capture({
  capture,
  captures,
  selected,
  onSelect,
}: {
  capture: CaptureDetail
  captures: CaptureSummary[]
  selected: CaptureSummary
  onSelect: (id: string | null) => void
}) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const from = useLocation().state as { fromList?: boolean } | null
  const canWrite = !!useSession().actor?.capabilities.includes("hero:write")
  const heads = usePublicHeroes(headsByCode)
  const pictures = useBuildPictures(capture)
  const { root, split, fits } = useSplit()
  const { search, setSearch, settled: q } = useUrlSearch()
  const reviewOnly = params.get("show") === "review"
  const heroId = params.get("hero")

  const rows = useMemo(() => heroRows(capture, { query: q, reviewOnly }), [capture, q, reviewOnly])
  const hero = capture.heroes.find((entry) => entry.heroId === heroId)
  const at = rows.findIndex((entry) => entry.heroId === heroId)
  const faceOf = (entry: BuildHero) => (entry.heroCode ? heads.data?.get(entry.heroCode) : undefined)

  const set = (key: string, value: string) =>
    setParams(
      (now) => {
        const next = new URLSearchParams(now)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )

  // Beside the list there is always a hero to read: one with a build in review if there is any.
  const first = (rows.find((entry) => openBuilds(entry) > 0) ?? rows[0])?.heroId
  useEffect(() => {
    if (!heroId && first && fits()) set("hero", first)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `set` only writes the address.
  }, [heroId, first, fits])

  return (
    <SplitPage
      root={root}
      split={split}
      title="Tướng"
      within="/builds"
      actions={
        <CaptureTools
          captures={captures}
          selected={selected}
          detail={capture}
          pictures={pictures}
          onSelect={onSelect}
          onHero={(id) => set("hero", id)}
        />
      }
      listLabel="Tướng trong lần chụp"
      list={
        <BuildHeroes
          capture={capture}
          rows={rows}
          faceOf={faceOf}
          search={search}
          onSearch={setSearch}
          reviewOnly={reviewOnly}
          onReviewOnly={(on) => set("show", on ? "review" : "")}
          current={hero?.heroId}
          beside={split}
        />
      }
      open={!!heroId}
    >
      {hero ? (
        <HeroBuilds
          capture={capture}
          hero={hero}
          faceUrl={faceOf(hero)}
          around={{ before: rows[at - 1], after: at < 0 ? rows[0] : rows[at + 1] }}
          pictures={pictures}
          canWrite={canWrite}
          onOpen={(id) => set("hero", id)}
          onBack={() => (from?.fromList ? void navigate(-1) : set("hero", ""))}
        />
      ) : (
        !!heroId && <EmptyState className="m-auto">Lần chụp này không có tướng đó</EmptyState>
      )}
      {pictures.field}
    </SplitPage>
  )
}
