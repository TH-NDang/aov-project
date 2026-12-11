import { ChevronRight, CircleCheck, Loader2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import type { GameNeed } from "../../model/game-needs"
import type { ProgressStep } from "../../model/recording-progress"
import "./game-needs.css"

/**
 * What the game on the desk still lacks, always in sight while it is recorded: a press on a part opens the tool that
 * records it. The way on to the next game that lacks something stands at its end.
 */
export function GameNeeds({
  needs,
  next,
  pending,
  onStep,
  onNext,
}: {
  needs: readonly GameNeed[]
  /** What the next game is looked for by, in words: a game that lacks anything, or one part. */
  next: string
  /** The games of the tournament are being read. */
  pending: boolean
  onStep: (step: ProgressStep) => void
  onNext: () => void
}) {
  return (
    <section className="esp-needs" aria-label="Phần còn thiếu của ván">
      {needs.length ? (
        <div className="esp-needs-list">
          <span className="esp-needs-label">Còn thiếu</span>
          {needs.map(({ step, label, count, required }) => (
            <button
              key={step.id}
              type="button"
              className="esp-need"
              data-required={required || undefined}
              title={`${step.label}: ${step.detail}`}
              onClick={() => onStep(step)}
            >
              {label}
              {count && <span className="esp-num">{count}</span>}
            </button>
          ))}
        </div>
      ) : (
        <p className="esp-needs-list esp-needs-full">
          <CircleCheck size={16} aria-hidden />
          Ván này đã ghi đủ
        </p>
      )}
      <Button
        type="button"
        size="sm"
        variant={needs.length ? "ghost" : "outline"}
        className="esp-needs-next shrink-0 px-2"
        disabled={pending}
        aria-label={`Ván kế ${next}`}
        title={`Sang ván kế ${next}`}
        onClick={onNext}
      >
        <span>
          Ván kế<span className="esp-needs-for"> {next}</span>
        </span>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <ChevronRight aria-hidden />}
      </Button>
    </section>
  )
}
