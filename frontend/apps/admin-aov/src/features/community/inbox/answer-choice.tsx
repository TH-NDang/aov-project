import { useId, useState } from "react"
import { Textarea } from "@aov/ui/components/textarea"
import type { Outcome, Reason } from "./answers"
import "./answer-choice.css"

/** The most the service keeps of an answer. */
const MAX_TEXT = 2000
const OWN: Reason = { label: "Khác…", text: "" }

/** The answer being made: how the entry is settled and the words that go with it. Nothing is picked beforehand. */
export function useAnswer() {
  const [picked, setPicked] = useState<{ outcome: Outcome; reason: Reason } | null>(null)
  const [text, setText] = useState("")
  return {
    outcome: picked?.outcome,
    text: text.trim(),
    typed: text,
    own: picked?.reason === OWN,
    is: (outcome: Outcome, reason: Reason) => picked?.outcome === outcome && picked.reason === reason,
    pick: (outcome: Outcome, reason: Reason) => {
      setPicked({ outcome, reason })
      setText(reason.text)
    },
    setText,
  }
}

/**
 * The usual reasons under each way to settle an entry. Picking one makes the whole answer, so the button under the
 * entry takes its name from it. The words show under their reasons, open to change, where somebody outside the staff reads
 * them.
 */
export function AnswerChoice({
  answer,
  outcomes,
  reader,
}: {
  answer: ReturnType<typeof useAnswer>
  outcomes: readonly Outcome[]
  /** Who reads the words, when it is not only the staff. */
  reader?: string
}) {
  const name = useId()
  return (
    <div className="inb-answer">
      {outcomes.map((outcome) => (
        <fieldset key={outcome.key} className="inb-reasons">
          <legend className="type-label">{outcomes.length > 1 ? outcome.label : "Lý do"}</legend>
          {[...outcome.reasons, OWN].map((reason) => (
            <label key={reason.label} className="inb-reason type-body">
              <input
                type="radio"
                name={name}
                className="sr-only"
                checked={answer.is(outcome, reason)}
                onChange={() => answer.pick(outcome, reason)}
              />
              {reason.label}
            </label>
          ))}
          {answer.outcome === outcome && (reader || answer.own) && (
            <label className="inb-words">
              <span className="type-meta">{reader ? `${reader} đọc được câu này` : "Lý do"}</span>
              <Textarea
                // Words of one's own are typed at once.
                key={String(answer.own)}
                autoFocus={answer.own}
                rows={3}
                maxLength={MAX_TEXT}
                value={answer.typed}
                onChange={(event) => answer.setText(event.target.value)}
              />
            </label>
          )}
        </fieldset>
      ))}
    </div>
  )
}
