import { ArrowLeft } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { MediaImage } from "@/components/media-image"
import { formatNumber } from "@/lib/text"
import type { LibraryImage } from "../../api/image-library-api"
import type { CreditDraft } from "../../model/image-library"
import { CreditForm } from "./credit-form"
import "./credit-pane.css"

const SHOWN = 17

/** The images chosen in the list, given one source together. */
export function CreditPane({
  images,
  draft,
  onDraft,
  onSaved,
  onClear,
  onBack,
}: {
  images: readonly LibraryImage[]
  draft: CreditDraft
  onDraft: (draft: CreditDraft) => void
  onSaved: (saved: ReadonlySet<string>) => void
  onClear: () => void
  onBack: () => void
}) {
  const more = images.length - SHOWN
  return (
    <section className="crp" aria-label="Nguồn cho ảnh đã chọn">
      <header className="crp-head">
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
        <h2 className="type-section-title">Nguồn cho {formatNumber(images.length)} ảnh</h2>
      </header>
      <div className="crp-images" aria-hidden>
        {images.slice(0, more === 1 ? SHOWN + 1 : SHOWN).map((image) => (
          <MediaImage key={image.id} path={image.currentUrl} className="crp-image" />
        ))}
        {more > 1 && <span className="crp-more type-label">+{formatNumber(more)}</span>}
      </div>
      <CreditForm
        images={images}
        draft={draft}
        onDraft={onDraft}
        action={`Ghi nguồn ${formatNumber(images.length)} ảnh`}
        onSaved={onSaved}
        onCancel={onClear}
        cancelLabel="Thôi chọn"
      />
    </section>
  )
}
