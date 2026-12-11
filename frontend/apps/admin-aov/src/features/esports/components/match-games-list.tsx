import type { ReactNode } from "react"
import { ChevronRight, CircleAlert, CircleCheck, Hourglass } from "lucide-react"
import { cn } from "@aov/ui/lib/utils"
import type { MatchRecording, MatchRecordingState } from "../model/match-recording"
import { ProgressBadge } from "./game/progress-badge"

export const MATCH_STATE_LABELS: Record<MatchRecordingState, string> = {
  upcoming: "Chưa diễn ra",
  missing: "Cần bổ sung",
  unconfirmed: "Chờ xuất bản",
  complete: "Hoàn tất",
}

const STATE_ICONS = { missing: CircleAlert, unconfirmed: Hourglass, complete: CircleCheck } as const

/**
 * The games of a match, a line to each: how far it is recorded and what it still lacks, then the games the score says
 * were played but nobody recorded. Every line opens the recording desk, at its game.
 */
export function MatchGamesList({
  recording,
  onOpen,
}: {
  recording: MatchRecording
  onOpen: (gameId?: string) => void
}) {
  if (recording.state === "upcoming") return null
  const Icon = STATE_ICONS[recording.state]
  const shared = sharedWait(recording)
  const recorded = new Set(recording.games.map((game) => game.number))
  // Games the score says were played but nobody recorded yet, numbered after the gaps.
  const missing = Math.max(0, (recording.expected ?? 0) - recording.games.length)
  const nextNumbers: number[] = []
  for (let number = 1; nextNumbers.length < missing; number++) if (!recorded.has(number)) nextNumbers.push(number)

  return (
    <section
      data-recording={recording.state}
      className="border-b"
      aria-label={`Tình trạng ghi: ${MATCH_STATE_LABELS[recording.state]}`}
    >
      <header className="flex items-center justify-between gap-3 px-5 pt-3 pb-1">
        <h3 className="type-label text-muted-foreground">Ván đấu</h3>
        <span
          className={cn(
            "inline-flex items-center gap-1 text-xs font-semibold",
            recording.state === "missing" && "text-destructive",
            recording.state === "unconfirmed" && "text-[var(--esp-gold-text)]",
            recording.state === "complete" && "text-[var(--esp-live)]",
          )}
        >
          <Icon size={14} aria-hidden /> {shared ?? MATCH_STATE_LABELS[recording.state]}
        </span>
      </header>
      <ul className="pb-2">
        {recording.games.map((game) => {
          const gaps = shared ? [] : recording.gaps.filter((gap) => gap.gameId === game.id)
          return (
            <li key={game.id}>
              <GameLine label={`Mở ván ${game.number}`} onClick={() => onOpen(game.id)}>
                <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
                  <span className="text-sm font-semibold">Ván {game.number}</span>
                  {gaps.map((gap) => (
                    <span key={gap.text} className={cn("type-meta", gap.kind === "missing" && "text-destructive")}>
                      {aboutGame(gap.text, game.number)}
                    </span>
                  ))}
                </span>
                <ProgressBadge progress={game.progress} />
              </GameLine>
            </li>
          )
        })}
        {absentRuns(nextNumbers).map(([first, last]) => (
          <li key={`absent-${first}`}>
            <GameLine onClick={() => onOpen()}>
              <span className="type-body min-w-0 flex-1 text-muted-foreground">
                {first === last ? `Ván ${first}` : `Ván ${first}–${last}`} chưa ghi
              </span>
            </GameLine>
          </li>
        ))}
      </ul>
    </section>
  )
}

function GameLine({ label, onClick, children }: { label?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex min-h-10 w-full items-center gap-3 px-5 py-1.5 text-left hover:bg-muted/60"
    >
      {children}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  )
}

/** What every game of a match waits for, when it is one thing: the head says it once and the lines stay short. */
function sharedWait({ state, games, gaps }: MatchRecording) {
  if (state !== "unconfirmed" || games.length < 2 || gaps.length !== games.length) return null
  const waits = games.map((game) => {
    const gap = gaps.find((entry) => entry.gameId === game.id)
    return gap && aboutGame(gap.text, game.number)
  })
  return waits.every((wait) => wait === waits[0]) ? waits[0] : null
}

/** What a gap says once its line already names the game: the text without the game it starts with. */
function aboutGame(text: string, number: number) {
  const rest = text.replace(`Ván ${number}`, "").replace(/^:?\s*/, "")
  return rest.charAt(0).toLocaleUpperCase("vi") + rest.slice(1)
}

/** Game numbers in runs that follow each other, so six games nobody recorded read as one "1–6". */
function absentRuns(numbers: number[]) {
  const runs: [number, number][] = []
  for (const number of numbers) {
    const last = runs.at(-1)
    if (last && last[1] === number - 1) last[1] = number
    else runs.push([number, number])
  }
  return runs
}
