import { useState, type Dispatch, type SetStateAction } from "react"
import { ArrowLeft, Crop, Crosshair, ImageUp, Plus } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { LocalTime } from "@aov/ui/components/local-time"
import { currentMediaSources } from "@aov/ui/lib/media-credit"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { useSession } from "@/app/auth/auth-gate"
import { ErrorState, LoadingState } from "@/components/query-state"
import { MediaImage } from "@/components/media-image"
import { formatStorage } from "@/features/files/files-format"
import { AssetUpload } from "@/features/publishing/components/assets/asset-upload"
import { imageTypeLabel } from "@/lib/image-types"
import { isVideoPath } from "@/lib/media"
import type { LibraryImage } from "../../api/image-library-api"
import { imageName, needsSource, type CreditDraft } from "../../model/image-library"
import {
  needsNoCredit,
  primarySource,
  sourceGap,
  sourceGapLabels,
  sourceInput,
  visibleSources,
} from "../../model/media-source-gaps"
import { usagePlaces } from "../../model/media-usage"
import { PortraitCutEditor } from "../characters/portrait-cut-editor"
import { CreditForm } from "../credit/credit-form"
import { croppedImageTypes, FocalPointEditor } from "../library/focal-point-editor"
import { ImageDeleteAction } from "../library/image-delete-action"
import { MediaCode } from "../library/media-code"
import { PicturePlaces } from "./picture-places"
import { PictureSources } from "./picture-sources"
import { PictureVersions } from "./picture-versions"
import { useCoverOf } from "./portrait-tool"
import { usePicture, usePictureUses } from "./use-picture"
import "./picture-detail.css"

/** Lifecycle of the image record; whether anything shows the image is what its places say. */
const STATES: Record<string, string> = { DEPRECATED: "Ngừng sử dụng", BLOCKED: "Bị khóa" }

type Tool = "focus" | "cut" | "file" | "source"

/** One image: what it is and what uses it, with the source it lacks asked for first. */
export function PictureDetail({
  assetId,
  listed,
  credit: [draft, setDraft],
  takeFocus,
  onBack,
  onCredited,
  onDeleted,
}: {
  assetId: string
  /** The image as the list it was opened from has it, to show while the rest is on its way. */
  listed?: LibraryImage
  /** The source being given to image after image, kept by the page around. */
  credit: [CreditDraft, Dispatch<SetStateAction<CreditDraft>>]
  /** The image was reached by saving the one before it, so the next key belongs to its form. */
  takeFocus: boolean
  /** The way to the list where the two take turns. */
  onBack: () => void
  onCredited: (saved: ReadonlySet<string>) => void
  onDeleted: (assetId: string) => void
}) {
  const writable = !!useSession().actor?.capabilities.includes("media:write")
  const [tool, setTool] = useState<Tool | null>(null)
  const [deleting, setDeleting] = useState(false)
  const read = usePicture(assetId)
  const uses = usePictureUses(assetId)

  const picture = read.data
  const type = picture?.semanticType ?? listed?.semanticType ?? ""
  const current = picture?.versions.find((version) => version.current)
  const url = current?.url ?? listed?.currentUrl ?? null
  const editable = writable && picture?.state === "ACTIVE"
  const sources = currentMediaSources(picture?.provenance ?? [], picture?.currentVersionId)
  const image: LibraryImage | undefined = picture && { ...picture, sources }
  const gap = image && !needsNoCredit(type) ? sourceGap(sources) : "none"
  const asks = editable && !!image && needsSource(image)
  const main = primarySource(sources)
  const place = usagePlaces(uses.data?.items ?? [])[0]
  const name = place?.title ?? (listed ? imageName(listed) : imageTypeLabel(type))
  const cover = useCoverOf(uses.data?.items ?? [], editable)
  const toggle = (next: Tool) => setTool((now) => (now === next ? null : next))
  const close = () => setTool(null)

  return (
    <article className="pcd" aria-label={name}>
      <header className="pcd-head">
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
        <h2 className="type-section-title min-w-0 break-words">{name}</h2>
      </header>
      {read.isError && <ErrorState error={read.error} onRetry={() => void read.refetch()} />}

      {tool === "focus" ? (
        <FocalPointEditor assetId={assetId} writable={!!editable} />
      ) : tool === "cut" && cover ? (
        <PortraitCutEditor portraitAssetId={assetId} coverAssetId={cover} onClose={close} />
      ) : (
        url && (
          <a href={url} target="_blank" rel="noreferrer" className="pcd-picture" title="Mở ảnh gốc">
            <MediaImage path={url} />
          </a>
        )
      )}
      <MetaFacts
        look="chips"
        facts={[
          { key: "type", value: imageTypeLabel(type) },
          current && { key: "size", value: `${current.width} × ${current.height}` },
          current && { key: "bytes", value: formatStorage(current.sizeBytes) },
          !!picture && !!STATES[picture.state] && { key: "state", value: STATES[picture.state], tone: "warn" },
          !!picture && !picture.currentVersionId && { key: "state", value: "Chưa tải lên xong", tone: "warn" },
        ]}
      />
      {editable && !!current && (
        <div className="pcd-tools">
          {croppedImageTypes.has(type) && (
            <Button
              type="button"
              size="sm"
              variant={tool === "focus" ? "secondary" : "outline"}
              aria-pressed={tool === "focus"}
              title="Điểm luôn nằm trong khung khi ảnh bị cắt"
              onClick={() => toggle("focus")}
            >
              <Crosshair /> Điểm chính
            </Button>
          )}
          {cover && (
            <Button
              type="button"
              size="sm"
              variant={tool === "cut" ? "secondary" : "outline"}
              aria-pressed={tool === "cut"}
              onClick={() => toggle("cut")}
            >
              <Crop /> Cắt lại từ ảnh nền
            </Button>
          )}
          {/* The upload takes pictures only; a clip is replaced by giving its term another one. */}
          {!isVideoPath(url) && (
            <Button
              type="button"
              size="sm"
              variant={tool === "file" ? "secondary" : "outline"}
              aria-pressed={tool === "file"}
              title="Tệp nét hơn của cùng tấm ảnh, mọi nơi đang dùng đổi theo"
              onClick={() => toggle("file")}
            >
              <ImageUp /> Thay tệp nét hơn
            </Button>
          )}
        </div>
      )}
      {tool === "file" && (
        <AssetUpload
          semanticType={type}
          replaces={assetId}
          initial={main && sourceInput(main)}
          onBusyChange={() => {}}
          onUploaded={close}
        />
      )}

      {!read.isError && (
        <section className="pcd-part" aria-label="Nguồn ảnh">
          <div className="pcd-part-head">
            <h3 className="type-label">Nguồn</h3>
            {gap !== "none" && <span className="type-meta text-(--aov-warning)">{sourceGapLabels[gap]}</span>}
            {editable && !asks && !needsNoCredit(type) && tool !== "source" && (
              <Button type="button" size="sm" variant="ghost" className="ml-auto" onClick={() => setTool("source")}>
                <Plus /> Nguồn khác
              </Button>
            )}
          </div>
          {!picture ? (
            <LoadingState />
          ) : needsNoCredit(type) ? (
            <p className="type-meta">Ảnh của người dùng, không cần ghi nguồn.</p>
          ) : (
            <PictureSources assetId={assetId} sources={visibleSources(sources)} editable={!!editable} />
          )}
          {image && (asks || (editable && tool === "source")) && (
            <CreditForm
              images={[image]}
              draft={draft}
              onDraft={setDraft}
              action="Ghi nguồn"
              takeFocus={takeFocus || tool === "source"}
              onSaved={(saved) => {
                if (tool === "source") close()
                else onCredited(saved)
              }}
              onCancel={tool === "source" ? close : undefined}
            />
          )}
        </section>
      )}
      <PicturePlaces assetId={assetId} known={listed?.usage?.competition} />
      {!!picture && picture.versions.length > 1 && <PictureVersions picture={picture} editable={!!editable} />}
      {picture && (
        <footer className="pcd-foot">
          <div className="type-meta flex flex-wrap items-center gap-x-4">
            <span>
              Thêm <LocalTime value={picture.createdAt} />
            </span>
            <MediaCode value={picture.id} label="Mã ảnh" plain />
          </div>
          {writable && (
            <ImageDeleteAction
              asset={{ ...picture, currentUrl: url }}
              label={name}
              versionCount={picture.versions.length}
              disabled={deleting}
              onBusyChange={setDeleting}
              onDeleted={() => onDeleted(picture.id)}
            />
          )}
        </footer>
      )}
    </article>
  )
}
