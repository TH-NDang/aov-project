import { useId, type ReactNode } from "react"
import { CandidatePicture } from "@/features/tournaments/components/candidate-picture"
import type { LinkChoice } from "@/features/tournaments/model/link-review-runner"
import type { GroupCandidate } from "./name-groups"
import "./queue-choice.css"

/** The records a name may stand for as one choice, the one picked by hand among them. */
export function NameChoices({
  label,
  team,
  candidates,
  chosen,
  onChoose,
  children,
}: {
  label: string
  team: boolean
  candidates: readonly GroupCandidate[]
  chosen: LinkChoice | null
  onChoose: (choice: LinkChoice) => void
  /** How to reach anybody else. */
  children: ReactNode
}) {
  const name = useId()
  const offered: (LinkChoice & { detail?: string })[] = [...candidates]
  if (chosen && !candidates.some((candidate) => candidate.id === chosen.id)) offered.unshift(chosen)
  return (
    <fieldset className="tdy-choices">
      <legend className="type-label">{label}</legend>
      {offered.map((candidate) => (
        <label key={candidate.id} className="tdy-choice" data-checked={candidate.id === chosen?.id || undefined}>
          <input type="radio" name={name} checked={candidate.id === chosen?.id} onChange={() => onChoose(candidate)} />
          <CandidatePicture candidate={candidate} team={team} size={36} />
          <span className="min-w-0">
            <span className="type-body que-name">{candidate.name}</span>
            <span className="type-meta block">{candidate.detail ?? "Bạn chọn"}</span>
          </span>
        </label>
      ))}
      <div>{children}</div>
    </fieldset>
  )
}
