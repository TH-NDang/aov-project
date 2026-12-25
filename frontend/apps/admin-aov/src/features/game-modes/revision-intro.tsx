import { LocalTime } from "@aov/ui/components/local-time"
import { FactText } from "@/components/fact-fields"
import { IntroPart } from "./intro-part"

interface Intro {
  summary?: string | null
  observedOn?: string | null
}

/** What readers see first of a guide or a map: a few words about it, what it is called and when it was read in the game. */
export function RevisionIntro({
  content,
  name,
  onChange,
}: {
  content: Intro
  /** What the text that names it is called, and that text. */
  name: { label: string; value: string; onChange: (value: string | null) => void }
  /** None for someone who may only read. */
  onChange?: (patch: Intro) => void
}) {
  return (
    <div className="rvp-form">
      <IntroPart value={content.summary} onChange={onChange && ((summary) => onChange({ summary }))} />
      <dl className="fct-list">
        <FactText
          label={name.label}
          maxLength={120}
          value={name.value}
          onChange={onChange && ((value) => name.onChange(value || null))}
        />
        <FactText
          label="Ghi trong game"
          type="date"
          value={content.observedOn ?? ""}
          onChange={onChange && ((value) => onChange({ observedOn: value || null }))}
        >
          <LocalTime value={content.observedOn} />
        </FactText>
      </dl>
    </div>
  )
}
