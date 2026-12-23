import { LocalTime } from "@aov/ui/components/local-time"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { formatStorage } from "@/features/files/files-format"
import { VersionReuseButton } from "../library/version-reuse-button"
import type { Picture } from "./use-picture"

/** The files this image had, newest first, to look at or to serve again. */
export function PictureVersions({ picture, editable }: { picture: Picture; editable: boolean }) {
  return (
    <section className="pcd-part" aria-label="Phiên bản">
      <h3 className="type-label">Phiên bản</h3>
      <ul className="pcd-places">
        {picture.versions.map((version) => (
          <li key={version.id} className="pcd-place">
            <a href={version.url} target="_blank" rel="noreferrer" className="pcd-version" title="Mở tệp gốc">
              <img src={version.url} alt="" loading="lazy" decoding="async" />
              <span className="min-w-0">
                <span className="type-body block">Bản {version.versionNo}</span>
                <span className="type-meta block">
                  <MetaFacts
                    facts={[
                      { key: "size", value: `${version.width} × ${version.height}` },
                      { key: "bytes", value: formatStorage(version.sizeBytes) },
                      { key: "at", value: <LocalTime value={version.createdAt} /> },
                    ]}
                  />
                </span>
              </span>
            </a>
            {version.current ? (
              <span className="type-meta shrink-0">Đang dùng</span>
            ) : (
              editable &&
              version.state === "READY" && (
                <VersionReuseButton asset={picture} versionNo={version.versionNo} versionId={version.id} />
              )
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
