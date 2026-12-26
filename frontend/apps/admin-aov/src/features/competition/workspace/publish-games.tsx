import type { ReactNode } from "react"
import { Link } from "react-router"
import type { DocumentView, GameContent } from "@aov/community-contracts"
import { ChevronRight, ShieldCheck } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { commonBlocks, commonGaps, type PublishRow } from "@/features/esports/model/match-publishing"
import { seriesLabel } from "@/features/esports/model/series-label"
import { matchPath } from "@/features/esports/pages/esports-shell"
import { tournamentError } from "@/features/tournaments/api/tournament-api"
import { gameFieldWords } from "@/features/tournaments/model/game-field-words"
import { Progress, type Workspace } from "./parts"
import { SheetSection } from "./side-sheet"
import { inSentence, useGamePublishing } from "./use-game-publishing"

/** How many gaps of a list of games are named. */
const SHOWN_GAPS = 5
/** How many of the games that cannot be published yet are listed, each with the way to it. */
const SHOWN_BLOCKED = 5

/** What a list of games misses in a line, the gap of most games first. */
const gapLine = (gaps: ReturnType<typeof commonGaps>) =>
  gaps
    .slice(0, SHOWN_GAPS)
    .map(({ label, games }) => `${inSentence(label)} (${games} ván)`)
    .join(", ")

/** What keeps one game from being published, in words: the steps a publication needs, else what the service says. */
function blockOf(row: PublishRow) {
  const steps = row.steps.filter((step) => step.blocks)
  if (steps.length)
    return steps
      .map((step) =>
        step.id === "result"
          ? "chưa có đội thắng"
          : `thiếu ${inSentence(step.label)}${step.count ? ` (${step.detail})` : ""}`,
      )
      .join(", ")
  return row.issues.map((field) => gameFieldWords(field, row.entry.content)).join("; ")
}

const withCapital = (text: string) => text.charAt(0).toLocaleUpperCase("vi") + text.slice(1)

/** Games in the same standing: how many, what they miss, and the action that publishes them. */
function GameGroup({ title, gaps, children }: { title: string; gaps?: string; children?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2">
      <span className="min-w-60 flex-1">
        <span className="type-body block">{title}</span>
        {gaps && <span className="type-meta block">{gaps}</span>}
      </span>
      {children}
    </li>
  )
}

/**
 * Every game of the tournament: how many are public, how many could be now, and the actions that publish those. A game
 * that lacks what nobody saw is published by its own action, which says what readers will find unknown. A game whose
 * heroes were only in a broadcast that is gone is counted apart and asks for nothing.
 */
export function PublishGames({ ws }: { ws: Workspace }) {
  const { games, ready, partial, blocked, lost, published, publishable, run, failures, busy, error, start, label } =
    useGamePublishing(ws)
  const seriesOf = (game: DocumentView<GameContent>) => ws.series.find((row) => row.id === game.content.seriesId)
  const placeOf = (game: DocumentView<GameContent>) => {
    const series = seriesOf(game)
    return `${series ? seriesLabel(series.content) || `${ws.team(series.content.teamAId).name} gặp ${ws.team(series.content.teamBId).name}` : "Trận"}, Ván ${game.content.number}`
  }
  return (
    <SheetSection
      title="Ván đấu"
      meta={games && `${published}/${publishable} đã xuất bản`}
      action={
        <Button type="button" variant="ghost" size="sm" onClick={() => ws.go("record")}>
          Xem từng ván
        </Button>
      }
    >
      <div className="space-y-2 px-5 pb-3">
        {!games ? (
          <p className="type-meta">Đang đếm các ván đã ghi…</p>
        ) : (
          <>
            <Progress value={published} total={publishable} tone={published === publishable ? "ok" : "gold"} />
            <ul className="empty:hidden">
              {(ready.length > 0 || run.running?.batch === "ready") && (
                <GameGroup title={`${ready.length} ván đủ dữ liệu`}>
                  {ws.access.canPublish && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      aria-label={label("ready", `Xuất bản ${ready.length} ván đủ dữ liệu`)}
                      onClick={() => void start("ready", ready)}
                    >
                      <ShieldCheck aria-hidden /> {label("ready", `Xuất bản ${ready.length} ván`)}
                    </Button>
                  )}
                </GameGroup>
              )}
              {(partial.length > 0 || run.running?.batch === "partial") && (
                <GameGroup
                  title={`${partial.length} ván còn thiếu`}
                  gaps={`Thiếu ${gapLine(commonGaps(partial))}. Vẫn xuất bản được: người xem thấy phần thiếu là chưa rõ.`}
                >
                  {ws.access.canPublish && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      aria-label={label("partial", `Xuất bản ${partial.length} ván còn thiếu`)}
                      onClick={() => void start("partial", partial)}
                    >
                      {label("partial", `Xuất bản ${partial.length} ván`)}
                    </Button>
                  )}
                </GameGroup>
              )}
              {blocked.length > 0 && (
                <GameGroup
                  title={`${blocked.length} ván chưa xuất bản được`}
                  gaps={`${withCapital(gapLine(commonBlocks(blocked, gameFieldWords)))}. ${
                    blocked.some((row) => row.steps.some((step) => step.blocks))
                      ? "Một ván cần đủ tướng của hai đội và đội thắng."
                      : "Mở từng ván để sửa phần ghi sai."
                  }`}
                />
              )}
              {lost.length > 0 && (
                <GameGroup
                  title={`${lost.length} ván không có video`}
                  gaps="Trận không còn video để xem lại nên không ghi thêm được tướng; trận vẫn có kết quả."
                />
              )}
            </ul>
          </>
        )}
        {blocked.length > 0 && (
          <ul className="max-h-64 overflow-y-auto" aria-label="Các ván chưa xuất bản được">
            {blocked.slice(0, SHOWN_BLOCKED).map((row) => (
              <li key={row.entry.id} className="border-b last:border-b-0">
                <Link
                  to={`${matchPath(ws.entry.id, row.entry.content.seriesId)}?edit=1&game=${row.entry.id}`}
                  className="flex items-center gap-2 py-2 hover:bg-muted/60"
                >
                  <span className="min-w-0 flex-1">
                    <span className="type-body block truncate">{placeOf(row.entry)}</span>
                    <span className="type-meta block">{withCapital(blockOf(row))}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
            {blocked.length > SHOWN_BLOCKED && (
              <li className="type-meta py-2">Và {blocked.length - SHOWN_BLOCKED} ván khác, xem ở “Ghi ván”.</li>
            )}
          </ul>
        )}
        {error && (
          <p className="type-body text-destructive" role="alert">
            {tournamentError(error)}
          </p>
        )}
        {failures.length > 0 && (
          <div className="space-y-1.5" role="alert">
            <p className="type-label text-destructive">Không xuất bản được {failures.length} ván</p>
            <ul className="max-h-64 overflow-y-auto">
              {failures.map(({ game, reason }) => (
                <li key={game.id} className="border-b last:border-b-0">
                  <Link
                    to={`${matchPath(ws.entry.id, game.content.seriesId)}?edit=1&game=${game.id}`}
                    className="flex items-center gap-2 py-2 hover:bg-muted/60"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="type-body block truncate">{placeOf(game)}</span>
                      <span className="type-meta block truncate" title={reason}>
                        {reason}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </SheetSection>
  )
}
