import { ExternalLink } from "lucide-react"
import { PageReference } from "@/features/community/components/page-reference"
import { creditHttpUrl } from "@aov/ui/lib/media-credit"
import { sourceOrigin } from "../../model/media-source-gaps"
import { MediaReferencesEditor } from "../sources/media-references-editor"
import type { PictureSource } from "./use-picture"

/** Who owns the image and where it was taken from, once for each source it names. */
export function PictureSources({
  assetId,
  sources,
  editable,
}: {
  assetId: string
  sources: readonly PictureSource[]
  editable: boolean
}) {
  return sources.map((source) => {
    const url = creditHttpUrl(source.url)
    const contact = creditHttpUrl(source.contactUrl)
    const owner = source.ownerName?.trim()
    return (
      <dl key={source.id} className="pcd-source">
        <dt className="type-meta">Chủ sở hữu</dt>
        <dd className="type-body">
          {source.ownerPageId ? (
            <PageReference id={source.ownerPageId} label={owner || "Hồ sơ chủ sở hữu"} />
          ) : (
            owner || <span className="text-(--aov-warning)">Chưa ghi</span>
          )}
        </dd>
        <dt className="type-meta">Lấy từ</dt>
        <dd className="type-body">
          {url ? (
            <a href={url} target="_blank" rel="noreferrer" className="pcd-link">
              {sourceOrigin(source)} <ExternalLink aria-hidden />
            </a>
          ) : (
            sourceOrigin(source)
          )}
          {source.note && <span className="type-meta block whitespace-pre-wrap">{source.note}</span>}
        </dd>
        {source.relatedPageId && (
          <>
            <dt className="type-meta">Nói về</dt>
            <dd className="type-body">
              <PageReference id={source.relatedPageId} />
            </dd>
          </>
        )}
        {contact && (
          <>
            <dt className="type-meta">Liên hệ</dt>
            <dd className="type-body">
              <a href={contact} target="_blank" rel="noreferrer" className="pcd-link">
                {source.contactUrl} <ExternalLink aria-hidden />
              </a>
            </dd>
          </>
        )}
        {editable && !source.unverified && (
          <dd className="pcd-source-tools">
            <MediaReferencesEditor assetId={assetId} source={source} />
          </dd>
        )}
      </dl>
    )
  })
}
