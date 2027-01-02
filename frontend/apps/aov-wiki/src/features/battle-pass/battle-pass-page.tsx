import { useMemo, useState } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useQuery } from "@tanstack/react-query"
import { useParams } from "react-router"
import type { LibraryVideo } from "@aov/ui/lib/video-library"
import { OfficialVideoCard } from "../../components/official-videos/official-video-card"
import { OfficialVideoTheater } from "../../components/official-videos/official-theater"
import { ShortsPlayer } from "../../components/official-videos/shorts-player"
import { facesOf, useHeroFaces } from "../../components/official-videos/use-hero-faces"
import { useOpenedVideo } from "../../components/official-videos/use-opened-video"
import { SkinPreview } from "../../components/skin-preview"
import { SlideRow } from "../../components/slide-row"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { readBattlePasses } from "../../lib/battle-pass"
import { passMetaSource } from "../../lib/battle-pass-meta"
import { PASS_SEASONS } from "../../lib/battle-pass-seasons"
import { battlePassVideosQuery } from "../../lib/library-api"
import { battlePassMeta, notFoundMeta } from "../../lib/seo/page-meta"
import { usePageHead } from "../../lib/seo/use-page-head"
import { skinCatalogQuery, type SkinEntry } from "../../lib/skin-api"
import { PassIndex } from "./pass-index"
import { PassStage } from "./pass-stage"
import { usePeekHeroes } from "./prize-peek"
import { useLeadHero } from "./use-lead-hero"
import "./battle-pass-page.css"

const NO_VIDEOS: LibraryVideo[] = []
const NO_SKINS: SkinEntry[] = []
const NO_GROUPS: SkinEntry[][] = []

/** Puts the stage at the top of the screen, under the header, after a ticket below put a pass on it. */
function showStage() {
  requestAnimationFrame(() => {
    const stage = document.querySelector<HTMLElement>(".wiki-pass-stage")
    if (!stage || stage.getBoundingClientRect().top >= 0) return
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    stage.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
  })
}

/**
 * Every battle pass (so su menh) the season lists, the official channels and the skin labels know (see
 * `lib/battle-pass.ts`): one pass on the stage, the newest unless the address names another (`/battle-pass/95`), then
 * every pass by year, then the channels' videos about the battle pass itself. Videos play in the Wiki's theater,
 * Shorts in the Shorts player, and a skin opens the skin viewer with its own videos; the viewer steps through the row
 * the skin was opened from.
 */
export function BattlePassPage() {
  const scope = useWikiContext()
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const { pass: named } = useParams()
  const faces = useHeroFaces()
  const peeks = usePeekHeroes()
  const watch = useOpenedVideo("watch")
  const short = useOpenedVideo("short")
  const videos = useQuery(battlePassVideosQuery())
  const skins = useQuery(skinCatalogQuery(scope))
  const [skin, setSkin] = useState<SkinEntry | null>(null)
  const [skinRow, setSkinRow] = useState<SkinEntry[]>(NO_SKINS)
  const skinGroups = useMemo(() => (skinRow.length ? [skinRow] : NO_GROUPS), [skinRow])
  const [skinOpen, setSkinOpen] = useState(false)

  const book = useMemo(
    () => readBattlePasses(videos.data ?? NO_VIDEOS, skins.data?.items ?? NO_SKINS, PASS_SEASONS),
    [videos.data, skins.data],
  )
  const ready = videos.isSuccess && !skins.isPending
  const found = book.passes.findIndex((pass) => String(pass.number) === named)
  const index = Math.max(0, found)
  const pass = book.passes[index]
  const newer = book.passes[index - 1]
  const older = book.passes[index + 1]
  // Before the skins arrive a pass knows only the heroes among its rewards, so any of them would look like its lead.
  const lead = useLeadHero(ready ? pass : undefined)

  // The bare address is the section's page and the layout describes it; a pass's own address describes that pass.
  usePageHead(
    !named || !ready || !pass
      ? null
      : found < 0
        ? notFoundMeta(scope.locale, `/battle-pass/${encodeURIComponent(named)}`, "battlePass")
        : battlePassMeta(
            passMetaSource(pass, scope.locale, lead.hero && { name: lead.hero.name, art: lead.art }),
            scope.locale,
          ),
  )

  // The theater plays the list a video was opened from: the pass on the stage, the general videos, or the pass a link
  // names.
  const playlist = useMemo(() => {
    if (!watch.id) return NO_VIDEOS
    const holds = (list: readonly LibraryVideo[]) => list.some((video) => video.id === watch.id)
    const stage = pass?.videos.map((row) => row.video) ?? NO_VIDEOS
    if (holds(stage)) return stage
    if (holds(book.about)) return book.about
    const other = book.passes.find((row) => row.videos.some(({ video }) => video.id === watch.id))
    return other?.videos.map((row) => row.video) ?? NO_VIDEOS
  }, [watch.id, pass, book])
  const shorts = useMemo(() => {
    if (!short.id) return pass?.shorts ?? NO_VIDEOS
    return book.passes.find((row) => row.shorts.some((video) => video.id === short.id))?.shorts ?? NO_VIDEOS
  }, [short.id, pass, book])

  function openSkin(entry: SkinEntry, row: readonly SkinEntry[]) {
    setSkin(entry)
    setSkinRow([...row])
    setSkinOpen(true)
  }

  return (
    <div className="wiki-pass-page" aria-busy={!ready}>
      {/* The stage opens the page and its plate names it; the header does on a phone. */}
      {wide && <h1 className="sr-only">{text("Sổ sứ mệnh", "Battle Pass")}</h1>}

      {videos.isError && !videos.data ? (
        <div className="wiki-pass-error" role="alert">
          <p>{text("Chưa tải được video của kênh chính thức.", "The official videos could not be loaded.")}</p>
          <button type="button" onClick={() => void videos.refetch()} disabled={videos.isFetching}>
            {text("Thử lại", "Retry")}
          </button>
        </div>
      ) : !ready || !pass ? (
        <div className="wiki-pass-loading" aria-label={text("Đang tải Sổ sứ mệnh", "Loading battle passes")}>
          <span />
          <span />
        </div>
      ) : (
        <>
          <PassStage
            key={pass.number}
            pass={pass}
            older={older}
            newer={newer}
            faces={faces}
            peeks={peeks}
            lead={lead}
            onOpenSkin={openSkin}
            onOpenVideo={(video) => watch.open(video.id)}
            onOpenShort={(video) => short.open(video.id)}
          />
          <PassIndex passes={book.passes} heroes={peeks} current={pass.number} onPick={showStage} />
          {book.about.length > 0 && (
            <section className="wiki-pass-about" aria-labelledby="wiki-pass-about-title">
              <h2 id="wiki-pass-about-title">
                {text("Về Sổ sứ mệnh", "About the Battle Pass")} <small>{book.about.length}</small>
              </h2>
              <SlideRow as="ul" row={{ className: "wiki-pass-about-row" }}>
                {book.about.map((video) => (
                  <li key={video.id} className="wiki-ov-cell">
                    <OfficialVideoCard
                      video={video}
                      faces={facesOf(faces, video.heroIds)}
                      onOpen={(row) => watch.open(row.id)}
                    />
                  </li>
                ))}
              </SlideRow>
            </section>
          )}
        </>
      )}

      <SkinPreview
        skin={skin}
        groups={skinGroups}
        open={skinOpen}
        onClose={() => setSkinOpen(false)}
        onMove={setSkin}
      />
      <ShortsPlayer
        shorts={shorts}
        openId={short.id}
        faces={faces}
        hasMore={false}
        onMore={() => undefined}
        onSelect={short.select}
        onClose={short.close}
      />
      <OfficialVideoTheater
        videos={playlist}
        openId={watch.id}
        heading={text("Sổ sứ mệnh", "Battle Pass")}
        onSelect={watch.select}
        onClose={watch.close}
      />
    </div>
  )
}
