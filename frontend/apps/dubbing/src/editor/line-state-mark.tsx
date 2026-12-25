import { Spinner } from "@aov/ui/components/spinner"
import type { LineState } from "@/model/line-state"

type Look = { words: string; tone?: "warn" | "bad" }

function look(state: LineState): Look | null {
  switch (state.kind) {
    case "making":
      return { words: "Đang tạo" }
    case "waiting":
      return { words: "Đang chờ" }
    case "untranslated":
      return { words: "Chưa dịch" }
    case "outdated":
      return { words: "Bản dịch cũ", tone: "warn" }
    case "silent":
      return { words: "Chưa có giọng" }
    case "changed":
      return { words: "Giọng cũ", tone: "warn" }
    case "fast":
      return { words: `Nhanh ${state.percent}%`, tone: "warn" }
    case "over":
      return { words: `Dài quá ${state.seconds.toLocaleString("vi")} giây`, tone: "bad" }
    case "ready":
      return null
  }
}

/** What a line still needs. A line that is ready says nothing. */
export function LineStateMark({ state }: { state: LineState }) {
  const shown = look(state)
  if (!shown) return null
  return (
    <span className="dub-state" data-tone={shown.tone}>
      {state.kind === "making" && <Spinner className="size-3" />}
      {shown.words}
    </span>
  )
}
