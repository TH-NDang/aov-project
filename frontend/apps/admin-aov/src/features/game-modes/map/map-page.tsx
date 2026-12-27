import { Fragment } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { X } from "lucide-react"
import { useParams } from "react-router"
import type { MapContent } from "@aov/ui/lib/battle-map"
import { Button } from "@aov/ui/components/button"
import { useSession } from "@/app/auth/auth-gate"
import { IconUpload } from "../auto-chess/guide-fields"
import { gameModeApi, gameModeKeys, uploadModeImage, type AdminMap } from "../game-mode-api"
import { RevisionGate, RevisionPage, retryUnlessAbsent, usePart, type RevisionPart } from "../revision-page"
import { RevisionIntro } from "../revision-intro"
import { SourcesPart } from "../sources-part"
import { usePictures } from "../use-pictures"
import { useRevisionDraft } from "../use-revision-draft"
import { MapAreasSection } from "./map-areas-section"
import { missingMapLabel, readMapJson, tidyMap } from "./map-edit-model"
import { MapLanesSection } from "./map-lanes-section"
import { MapObjectsSection, type MapSectionProps } from "./map-objects-section"
import { MapReliefPart } from "./map-relief-part"
import { StartMap } from "./map-start"
import { MapTempoSection } from "./map-tempo-section"
import { MapTerrainSection } from "./map-terrain-section"
import { WikiWordsProvider } from "./map-wiki-words"

const TITLE = "Bản đồ chiến trường"

const PARTS = ["objects", "areas", "terrain", "lanes", "tempo", "intro"] as const
type Part = (typeof PARTS)[number]

/** The battlefield map of a mode (the game's battlefield encyclopedia), saved and published as a whole. */
export function BattleMapPage() {
  const { modeId = "" } = useParams()
  const client = useQueryClient()
  const canWrite = !!useSession().actor?.capabilities.includes("gamemode:write")
  const map = useQuery({
    queryKey: gameModeKeys.map(modeId),
    queryFn: ({ signal }) => gameModeApi.map(modeId, signal),
    retry: retryUnlessAbsent,
    refetchOnWindowFocus: false,
  })
  const keep = (next: AdminMap) => {
    client.setQueryData(gameModeKeys.map(modeId), next)
    void client.invalidateQueries({ queryKey: gameModeKeys.list })
  }
  return (
    <RevisionGate
      title={TITLE}
      modeId={modeId}
      query={map}
      start={<StartMap modeId={modeId} canWrite={canWrite} onCreated={keep} />}
    >
      {(current) => <BattleMap modeId={modeId} current={current} canWrite={canWrite} onSaved={keep} />}
    </RevisionGate>
  )
}

function BattleMap({
  modeId,
  current,
  canWrite,
  onSaved,
}: {
  modeId: string
  current: AdminMap
  canWrite: boolean
  onSaved: (next: AdminMap) => void
}) {
  const part = usePart(PARTS)
  const { pictureOf, keep } = usePictures(current.images)
  const draft = useRevisionDraft<MapContent, AdminMap>({
    name: "bản đồ",
    current,
    calls: gameModeApi.mapRevisions(modeId),
    tidy: tidyMap,
    onSaved,
  })
  const { content } = draft
  const parts: RevisionPart<Part>[] = [
    ["objects", "Đối tượng", content.objects.length],
    ["areas", "Khu vực", content.areas.length],
    ["terrain", "Địa hình", content.terrain.length],
    ["lanes", "Đường", content.lanes.length],
    ["tempo", "Nhịp điệu", content.tempo.length],
    ["intro", "Giới thiệu"],
  ]
  const change = canWrite && !draft.busy ? draft.patch : undefined
  const section: MapSectionProps = {
    content,
    saved: current.content,
    setContent: draft.change,
    image: pictureOf,
    upload: async (file, kind, label) => {
      const assetId = await uploadModeImage(file, kind, {
        type: "GAME_CLIENT",
        label: "Bách khoa chiến trường trong game",
        note: `Uploaded map ${kind === "MAP_ICON" ? "icon" : "picture"} of ${label}: ${file.name}`,
      })
      keep(assetId, file)
      return assetId
    },
  }
  return (
    <RevisionPage
      title={TITLE}
      modeId={modeId}
      parts={parts}
      part={part}
      partOf={(path) => PARTS.find((key) => path.startsWith(key)) ?? "intro"}
      current={current}
      draft={draft}
      label={(path) => missingMapLabel(path, content)}
      file={`ban-do-${current.modeCode}`}
      readJson={readMapJson}
    >
      <WikiWordsProvider
        content={content}
        outdated={current.outdatedWordings}
        onChange={change && ((translations) => change({ translations }))}
      >
        {part === "objects" && <MapObjectsSection {...section} />}
        {part === "lanes" && <MapLanesSection {...section} />}
      </WikiWordsProvider>
      {part === "areas" && <MapAreasSection {...section} />}
      {part === "terrain" && <MapTerrainSection {...section} />}
      {part === "tempo" && <MapTempoSection {...section} />}
      {part === "intro" && (
        // Saved, every part is closed again.
        <Fragment key={current.revision.version}>
          <RevisionIntro
            content={content}
            name={{ label: "Tên", value: content.name ?? "", onChange: (name) => change?.({ name }) }}
            onChange={change}
          />
          <Ground
            src={pictureOf(content.backgroundAssetId)}
            onPick={
              change &&
              (async (file) => change({ backgroundAssetId: await section.upload(file, "GAME_MODE_ART", "background") }))
            }
            onRemove={change && (() => change({ backgroundAssetId: null }))}
          />
          <MapReliefPart
            content={content}
            image={pictureOf}
            upload={(file, label) => section.upload(file, "GAME_MODE_ART", label)}
            onChange={change && ((relief) => change({ relief }))}
          />
          <SourcesPart sources={content.sources} onChange={change && ((sources) => change({ sources }))} />
        </Fragment>
      )}
    </RevisionPage>
  )
}

/** The picture under the markers; without one the Wiki draws a plain ground. */
function Ground({
  src,
  onPick,
  onRemove,
}: {
  src?: string
  onPick?: (file: File) => Promise<void>
  onRemove?: () => void
}) {
  return (
    <section className="ent-part" aria-label="Ảnh nền">
      <h2 className="type-section-title">Ảnh nền</h2>
      <fieldset disabled={!onPick} className="flex flex-wrap items-center gap-4">
        <IconUpload size="lg" src={src} label="Tải ảnh nền" onFile={async (file) => onPick?.(file)} />
        <div className="grid gap-1">
          <p className="type-meta max-w-md">
            Ảnh vuông nhìn từ trên xuống, phe xanh ở góc dưới bên trái. Không có ảnh thì Wiki vẽ nền đơn giản.
          </p>
          {src && onRemove && (
            <Button type="button" size="sm" variant="ghost" className="justify-self-start" onClick={onRemove}>
              <X /> Bỏ ảnh nền
            </Button>
          )}
        </div>
      </fieldset>
    </section>
  )
}
