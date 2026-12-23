import type { SourceFile } from "./files-api"
import { fileKind, formatStorage } from "./files-format"
import { useSourceUrls } from "./source-links"
import "./source-file-grid.css"

const isPicture = (file: SourceFile) => file.contentType.startsWith("image/")

/** The files of a collection: pictures as they look, the others by their kind. */
export function SourceFileGrid({ files, onOpen }: { files: readonly SourceFile[]; onOpen: (id: string) => void }) {
  const urls = useSourceUrls(files.map((file) => (isPicture(file) ? file.sha256 : null)))
  return (
    <ul className="sfg" aria-label="Tệp trong bộ">
      {files.map((file) => {
        const url = isPicture(file) ? urls.url(file.sha256) : undefined
        const slash = file.path.lastIndexOf("/")
        return (
          <li key={file.id}>
            <button type="button" className="sfg-tile" title={file.path} onClick={() => onOpen(file.id)}>
              <span
                className="sfg-art"
                data-waiting={(isPicture(file) && !urls.failed(file.sha256) && !url) || undefined}
              >
                {url ? (
                  <img src={url} alt="" loading="lazy" onError={() => urls.retry(file.sha256)} />
                ) : (
                  <span className="type-meta">{fileKind(file.contentType)}</span>
                )}
              </span>
              <span className="sfg-name type-label">{file.path.slice(slash + 1)}</span>
              <span className="sfg-line type-meta">
                <span className="truncate">{file.path.slice(0, Math.max(0, slash))}</span>
                <span className="shrink-0 tabular-nums">{formatStorage(file.sizeBytes)}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
