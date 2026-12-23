import { useState } from "react"
import { FlaskConical } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { NativeSelect } from "@/components/native-select"
import { Segmented } from "@/components/segmented"
import { languageOptions } from "@/features/users/profile-preference-picker"
import { AdminDescriptionField } from "./rich-text-field"
import { StreamTextPreview } from "./stream-text-preview"

/** Game text is recognized in Admin and on the Wiki, text people write on Stream; each has rules of its own. */
type TextKind = "GAME" | "STREAM"

const KINDS = [
  ["GAME", "Mô tả game"],
  ["STREAM", "Bài trên Stream"],
] as const

const EXAMPLES: Record<TextKind, string> = {
  GAME: "Gây <b>sát thương phép</b> và làm chậm mục tiêu. Nhận <color=#16a34a>lá chắn</color> khi sử dụng chiêu.",
  STREAM:
    "AOG là giải chuyên nghiệp của Việt Nam, RoV Pro League (RPL) là giải của Thái Lan. Các đội đứng đầu gặp nhau ở AIC.",
}

/**
 * A scratch box for trying how a text reads. Game text is written in the same description box as every page, text for
 * Stream in the box people write in: both are written and read in one place, so there is no second pane. Nothing here
 * is saved.
 */
export function TextTrial() {
  const [kind, setKind] = useState<TextKind>("GAME")
  const [texts, setTexts] = useState<Record<TextKind, string>>({ GAME: "", STREAM: "" })
  const [locale, setLocale] = useState("vi-VN")
  const value = texts[kind]
  const change = (text: string) => setTexts((now) => ({ ...now, [kind]: text }))
  const field = { value, onChange: change, locale }
  return (
    <section aria-label="Thử nội dung" className="grid min-w-0 gap-3 pt-2">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented label="Loại văn bản" value={kind} options={KINDS} onChange={setKind} />
        <NativeSelect
          aria-label="Ngôn ngữ thử hiển thị"
          value={locale}
          onChange={(event) => setLocale(event.target.value)}
        >
          {languageOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
        {!value && (
          <Button type="button" variant="ghost" onClick={() => change(EXAMPLES[kind])}>
            <FlaskConical aria-hidden /> Dùng ví dụ
          </Button>
        )}
      </div>
      {kind === "STREAM" ? <StreamTextPreview {...field} /> : <AdminDescriptionField label="Nội dung thử" {...field} />}
    </section>
  )
}
