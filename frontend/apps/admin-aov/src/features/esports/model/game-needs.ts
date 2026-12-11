import type { ProgressStep, RecordingProgress } from "./recording-progress"

/** What a game still lacks, as short as a chip: the part, how much of it is there, and the step that records it. */
export type GameNeed = { step: ProgressStep; label: string; count: string | null; required: boolean }

const SHORT: Record<string, string> = { video: "Mốc video", draft: "Thứ tự chọn" }

/**
 * What a game still lacks, in the order it is recorded. Before the heroes of both teams are known only they and the
 * bans are asked for: the rest is read off a game that has begun.
 */
export function gameNeeds({ steps }: Pick<RecordingProgress, "steps">): GameNeed[] {
  const open = steps.filter((step) => step.id !== "checks" && !step.skipped && step.status !== "done")
  const drafting = steps.find((step) => step.id === "heroes")?.status !== "done"
  return (drafting ? open.filter((step) => step.required && step.target === "draft") : open).map((step) => {
    const { value, total } = step.count ?? { value: 0, total: 0 }
    const short = total > 0 && value < total
    return {
      step,
      label: step.id === "draft" && !short ? "Mốc chốt đội hình" : (step.gap ?? SHORT[step.id] ?? step.label),
      count: short ? `${value}/${total}` : null,
      required: step.required,
    }
  })
}
