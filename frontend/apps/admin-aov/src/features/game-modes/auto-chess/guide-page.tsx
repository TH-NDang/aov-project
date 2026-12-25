import { Fragment } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "react-router"
import { useSession } from "@/app/auth/auth-gate"
import { gameModeApi, gameModeKeys, uploadModeImage, type AdminGuide, type GuideContent } from "../game-mode-api"
import { missingLabel } from "../game-mode-import"
import { RevisionGate, RevisionPage, retryUnlessAbsent, usePart, type RevisionPart } from "../revision-page"
import { RevisionIntro } from "../revision-intro"
import { RulesEditor } from "../rules-editor"
import { usePictures } from "../use-pictures"
import { useRevisionDraft } from "../use-revision-draft"
import { BlessingsSection } from "./blessings-section"
import { GuideCommunity } from "./guide-community"
import type { SectionProps } from "./guide-model"
import { StartGuide } from "./guide-start"
import { ItemsSection } from "./items-section"
import { LineupsSection } from "./lineups-section"
import { QuestsSection } from "./quests-section"
import { TraitsSection } from "./traits-section"
import { UnitsSection } from "./units-section"

const TITLE = "Cẩm nang Cờ Liên Quân"

const PARTS = ["units", "traits", "items", "blessings", "quests", "lineups", "intro", "community"] as const
type Part = (typeof PARTS)[number]

/** The auto-chess encyclopedia of a mode, saved and published as a whole. */
export function AutoChessGuidePage() {
  const { modeId = "" } = useParams()
  const client = useQueryClient()
  const canWrite = !!useSession().actor?.capabilities.includes("gamemode:write")
  const guide = useQuery({
    queryKey: gameModeKeys.guide(modeId),
    queryFn: ({ signal }) => gameModeApi.guide(modeId, signal),
    retry: retryUnlessAbsent,
    refetchOnWindowFocus: false,
  })
  const keep = (next: AdminGuide) => {
    client.setQueryData(gameModeKeys.guide(modeId), next)
    void client.invalidateQueries({ queryKey: gameModeKeys.list })
  }
  return (
    <RevisionGate
      title={TITLE}
      modeId={modeId}
      query={guide}
      start={<StartGuide modeId={modeId} canWrite={canWrite} onCreated={keep} />}
    >
      {(current) => <Guide modeId={modeId} current={current} onSaved={keep} />}
    </RevisionGate>
  )
}

function Guide({
  modeId,
  current,
  onSaved,
}: {
  modeId: string
  current: AdminGuide
  onSaved: (next: AdminGuide) => void
}) {
  const capabilities = useSession().actor?.capabilities ?? []
  const part = usePart(PARTS)
  const { pictureOf, keep } = usePictures(current.images)
  const draft = useRevisionDraft<GuideContent, AdminGuide>({
    name: "cẩm nang",
    current,
    calls: gameModeApi.guideRevisions(modeId),
    onSaved,
  })
  const { content } = draft
  const parts: RevisionPart<Part>[] = [
    ["units", "Quân cờ", content.units.length],
    ["traits", "Phe/Nghề", content.traits.length],
    ["items", "Trang bị", content.items.length],
    ["blessings", "Chúc phúc", content.blessings.length],
    ["quests", "Nhiệm vụ", content.quests.length],
    ["lineups", "Đội hình", content.lineups.length],
    ["intro", "Giới thiệu"],
    ["community", "Cộng đồng"],
  ]
  const change = capabilities.includes("gamemode:write") && !draft.busy ? draft.patch : undefined
  const section: SectionProps = {
    content,
    saved: current.content,
    setContent: draft.change,
    image: pictureOf,
    upload: async (file, label) => {
      const assetId = await uploadModeImage(file, "AUTO_CHESS_ICON", {
        type: "GAME_CLIENT",
        label: "Bách khoa Cờ Liên Quân trong game",
        note: `Uploaded ${label}: ${file.name}`,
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
      label={(path) => missingLabel(path, content)}
      file={`cam-nang-${current.modeCode}`}
      readJson={(text) => JSON.parse(text) as GuideContent}
    >
      {part === "units" && <UnitsSection {...section} />}
      {part === "traits" && <TraitsSection {...section} />}
      {part === "items" && <ItemsSection {...section} />}
      {part === "blessings" && <BlessingsSection {...section} />}
      {part === "quests" && <QuestsSection {...section} />}
      {part === "lineups" && <LineupsSection {...section} />}
      {part === "intro" && (
        // Saved, every part is closed again.
        <Fragment key={current.revision.version}>
          <RevisionIntro
            content={content}
            name={{
              label: "Tên phiên bản",
              value: content.edition ?? "",
              onChange: (edition) => change?.({ edition }),
            }}
            onChange={change}
          />
          <section className="ent-part" aria-label="Luật cơ bản">
            <h2 className="type-section-title">Luật cơ bản</h2>
            <RulesEditor
              rules={content.rules}
              pictures={{ of: pictureOf, upload: (file) => section.upload(file, "rule picture") }}
              onChange={change && ((rules) => change({ rules }))}
            />
          </section>
        </Fragment>
      )}
      {part === "community" && (
        <GuideCommunity modeId={modeId} canPublish={capabilities.includes("gamemode:publish")} units={content.units} />
      )}
    </RevisionPage>
  )
}
