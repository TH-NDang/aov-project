import { LabelMarkTip, type LabelMarkLook } from "@aov/ui/components/label-mark"
import { useWikiText } from "../context/wiki-context"

/** How the Wiki draws its short labels; one place, so the look can change everywhere at once. */
export const WIKI_MARK_LOOK: LabelMarkLook = "word"

/**
 * The test server's mark: the words lettered in violet with the flask, which say what a test server is when pointed
 * at or tapped. Inside a link (`inside`) a press goes on to the link.
 */
export function TestServerMark({ inside = false, className }: { inside?: boolean; className?: string }) {
  const text = useWikiText()
  return (
    <LabelMarkTip
      face={{ word: text("THỬ NGHIỆM", "TEST"), glyph: "flask", tone: "violet" }}
      look={WIKI_MARK_LOOK}
      long={text("Máy chủ thử nghiệm", "Test server")}
      more={text("Còn có thể đổi trước khi lên bản chính thức.", "It may still change before the official release.")}
      inside={inside}
      className={className}
    />
  )
}

/**
 * The battle pass level that gives a skin, lettered in the Wiki's gold, which says so in words when pointed at or
 * tapped. Inside something pressed as a whole (`inside`) a press goes on to it.
 */
export function PassLevelMark({
  level,
  pass,
  inside = false,
  className,
}: {
  level: number
  pass?: number
  inside?: boolean
  className?: string
}) {
  const text = useWikiText()
  return (
    <LabelMarkTip
      face={{ word: text(`CẤP ${level}`, `LV ${level}`), glyph: "level", tone: "champagne", figure: String(level) }}
      look={WIKI_MARK_LOOK}
      long={
        pass
          ? text(`Sổ sứ mệnh ${pass}, cấp ${level}`, `Battle Pass ${pass}, level ${level}`)
          : text(`Sổ sứ mệnh, cấp ${level}`, `Battle Pass, level ${level}`)
      }
      more={text(`Nhận khi Sổ sứ mệnh lên cấp ${level}.`, `Given when the Battle Pass reaches level ${level}.`)}
      inside={inside}
      className={className}
    />
  )
}

/**
 * "New" on something a patch brought in, lettered in jade with a sparkle, which says what is new about it when
 * pointed at or tapped.
 */
export function NewMark({ more, className }: { more: string; className?: string }) {
  const text = useWikiText()
  return (
    <LabelMarkTip
      face={{ word: text("MỚI", "NEW"), glyph: "sparkle", tone: "jade" }}
      look={WIKI_MARK_LOOK}
      long={text("Mới ra", "New")}
      more={more}
      className={className}
    />
  )
}
