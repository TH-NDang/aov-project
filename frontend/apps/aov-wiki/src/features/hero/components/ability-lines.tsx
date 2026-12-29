import { useState } from "react"
import { skillRichLine, type SkillTextLine } from "@aov/ui/lib/skill-text"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiText } from "../../../context/wiki-context"
import { briefLines } from "../model/ability-brief"
import { AbilityWords } from "./ability-words"
import "./ability-lines.css"

/**
 * An ability's text, one idea a line. A long one keeps back its side conditions behind one button that opens them in
 * place; read `whole`, it holds back nothing.
 */
export function AbilityLines({ lines, whole }: { lines: readonly SkillTextLine[]; whole: boolean }) {
  const text = useWikiText()
  const [open, setOpen] = useState(false)
  const brief = whole ? lines : briefLines(lines)
  const more = lines.length - brief.length
  return (
    <>
      <ul className="aov-skill-text wiki-skill-prose">
        {(open ? lines : brief).map((line, n) => (
          <li key={n} data-detail={line.detail || undefined}>
            {line.lead && (
              <>
                <strong>
                  <AbilityWords>{line.lead}</AbilityWords>:
                </strong>{" "}
              </>
            )}
            <AbilityWords>{skillRichLine(line.text)}</AbilityWords>
          </li>
        ))}
      </ul>
      {more > 0 && (
        <button type="button" className="wiki-ability-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? text("Thu gọn", "Show less") : text(`Xem thêm ${more} ý`, `Show ${more} more points`)}
          <WikiIcon name="chevron" size={14} />
        </button>
      )}
    </>
  )
}
