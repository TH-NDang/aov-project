import { useRef } from "react"
import { Download, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { errorMessage } from "@/lib/api/errors"
import { formatNumber } from "@/lib/text"
import { catalogLanguageWord } from "@/features/terminology/catalog-languages"
import {
  fileOfMissing,
  readTranslationFile,
  textsOfFile,
  type FileTexts,
  type TranslationFile,
} from "./translation-file"
import type { TranslationCoverage } from "./translation-model"
import type { TypedTextEdits } from "./use-typed-texts"

function download(file: TranslationFile) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }))
  const link = document.createElement("a")
  link.href = url
  link.download = `ban-dich-${file.locale}.json`
  link.click()
  URL.revokeObjectURL(url)
}

/** Why some texts of a file were left out, or undefined when all of them are in. */
function leftOut({ changed, written, unknown }: FileTexts) {
  const parts = [
    changed && `${formatNumber(changed)} có bản tiếng Việt đã đổi`,
    written && `${formatNumber(written)} đã có bản dịch`,
    unknown && `${formatNumber(unknown)} không còn trên trang`,
  ].filter(Boolean)
  return parts.length ? `Bỏ qua: ${parts.join(", ")}.` : undefined
}

/** Takes what a language lacks out as a file, to be translated elsewhere, and puts the translations back in the boxes. */
export function TranslationFileButtons({
  coverage,
  locale,
  targets,
  edits,
  onLanguage,
}: {
  coverage: TranslationCoverage
  locale: string
  targets: readonly string[]
  edits: TypedTextEdits
  onLanguage: (locale: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const fill = async (file: File | undefined) => {
    if (!file) return
    try {
      const translations = readTranslationFile(await file.text())
      if (!targets.includes(translations.locale))
        throw new Error(`Trang này không dịch sang ${catalogLanguageWord(translations.locale)}.`)
      const found = textsOfFile(translations, coverage, edits.typed)
      edits.fill(found.texts)
      onLanguage(translations.locale)
      const description = leftOut(found)
      if (found.texts.length)
        toast.success(`Đã điền ${formatNumber(found.texts.length)} bản dịch, chưa đăng.`, { description })
      else toast.info("Tệp không có bản dịch nào mới.", { description })
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  return (
    <div className="trn-files">
      <Button
        type="button"
        variant="outline"
        size="sm"
        title={`Tải những chỗ ${catalogLanguageWord(locale)} còn thiếu về để dịch`}
        onClick={() => download(fileOfMissing(coverage.entries, locale, edits.typed))}
      >
        <Download aria-hidden /> Xuất tệp
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={edits.saving}
        title="Điền bản dịch từ tệp vào các ô"
        onClick={() => input.current?.click()}
      >
        <Upload aria-hidden /> Nhập tệp
      </Button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        tabIndex={-1}
        aria-label="Tệp bản dịch"
        onChange={(event) => {
          void fill(event.target.files?.[0])
          event.target.value = ""
        }}
      />
    </div>
  )
}
