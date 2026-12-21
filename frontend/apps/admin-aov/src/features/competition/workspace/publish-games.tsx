import type { ReactNode } from "react"
import { Link } from "react-router"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { DocumentView, GameContent } from "@aov/community-contracts"
import { ChevronRight, ShieldCheck } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { confirmAction } from "@/components/confirm-dialog"
import { publishGames } from "@/features/esports/data/match-publishing"
import { commonBlocks, commonGaps, publishRows, type PublishRow } from "@/features/esports/model/match-publishing"
import { recordingYear } from "@/features/esports/model/recording-eras"
import { seriesLabel } from "@/features/esports/model/series-label"
import { matchPath } from "@/features/esports/pages/esports-shell"
import { tournamentApi, tournamentError, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { gameFieldWords } from "@/features/tournaments/model/game-field-words"
import { Progress, type Workspace } from "./parts"
import { publishRunOf, updatePublishRun, usePublishRun, type PublishBatch, type PublishFailure } from "./publish-run"
import { SheetSection } from "./side-sheet"

/** How many gaps of a list of games are named. */
const SHOWN_GAPS = 5
/** How many of the games that cannot be published yet are listed, each with the way to it. */
const SHOWN_BLOCKED = 5

/** A bulk publication: the tournament it belongs to, its group and its games in the order they go out. */
type PublishOrder = { owner: string; batch: PublishBatch; entries: DocumentView<GameContent>[] }

/** A label inside a sentence: its first letter small, unless it is a short form such as MVP. */
const inSentence = (label: string) =>
  /^\p{Lu}\p{Ll}/u.test(label) ? label.charAt(0).toLocaleLowerCase("vi") + label.slice(1) : label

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
 * heroes were only in a broadcast that is gone is counted apart and asks for nothing. A run goes on while another step
 * is open; its progress stands on the action that started it.
 */
export function PublishGames({ ws }: { ws: Workspace }) {
  const client = useQueryClient()
  const tournamentId = ws.entry.id
  const run = usePublishRun(tournamentId)
  const games = ws.games
  const year = recordingYear(ws.entry.content.tournament)
  const rows = games ? publishRows(games, year, !!ws.entry.content.tournament.videosLost) : []
  const ready = rows.filter((row) => row.state === "ready")
  const partial = rows.filter((row) => row.state === "partial")
  const blocked = rows.filter((row) => row.state === "blocked")
  const lost = rows.filter((row) => row.state === "lost")
  const published = rows.length - ready.length - partial.length - blocked.length - lost.length
  // A game that can never be published is not counted against the tournament.
  const publishable = rows.length - lost.length
  // A game published since it was refused, here or on its match, is no failure any more.
  const failures = run.failures.filter(
    ({ game }) => rows.find((row) => row.entry.id === game.id)?.state !== "published",
  )
  const seriesOf = (game: DocumentView<GameContent>) => ws.series.find((row) => row.id === game.content.seriesId)
  const placeOf = (game: DocumentView<GameContent>) => {
    const series = seriesOf(game)
    return `${series ? seriesLabel(series.content) || `${ws.team(series.content.teamAId).name} gặp ${ws.team(series.content.teamBId).name}` : "Trận"}, Ván ${game.content.number}`
  }
  const publish = useMutation({
    mutationFn: async ({ owner, batch, entries }: PublishOrder) => {
      const refused: PublishFailure[] = []
      for (const [at, game] of entries.entries()) {
        const [result] = await publishGames(tournamentApi, [game])
        if (result && !result.ok)
          refused.push({
            game,
            reason: result.fields.length
              ? result.fields.map((field) => gameFieldWords(field, game.content)).join("; ")
              : result.message,
          })
        updatePublishRun(owner, () => ({
          running: { batch, done: at + 1, total: entries.length },
          failures: [...refused],
        }))
      }
      return refused
    },
    meta: { silent: true },
    // A pending run takes the callbacks of the latest render, which may show another tournament by then: the run ends
    // for the tournament it was started for.
    onSettled: async (_refused, _error, { owner }) => {
      updatePublishRun(owner, ({ failures: refused }) => ({ failures: refused }))
      await client.invalidateQueries({ queryKey: tournamentKeys.all })
    },
  })
  const busy = !!run.running || publish.isPending
  const start = async (batch: PublishBatch, chosen: PublishRow[]) => {
    const matches = new Set(chosen.map((row) => row.entry.content.seriesId)).size
    const replaced = chosen.filter((row) => row.progress.state === "changed").length
    const gaps = commonGaps(chosen)
    const confirmed = await confirmAction({
      title: `Xuất bản ${chosen.length} ván của ${matches} trận?`,
      description: `Mỗi ván được chốt và hiện ở trang công khai.${replaced ? ` ${replaced} ván thay bản đã xuất bản.` : ""}${
        gaps.length
          ? ` Phần còn thiếu hiện là chưa rõ: ${gaps.map(({ label, games: count }) => `${inSentence(label)} (${count} ván)`).join(", ")}. Bổ sung sau thì xuất bản lại.`
          : ""
      }`,
      confirmLabel: `Xuất bản ${chosen.length} ván`,
      tone: "publish",
    })
    // Another run may have started while the question was open.
    if (!confirmed || publishRunOf(tournamentId).running) return
    updatePublishRun(tournamentId, () => ({ running: { batch, done: 0, total: chosen.length }, failures: [] }))
    publish.mutate({ owner: tournamentId, batch, entries: chosen.map((row) => row.entry) })
  }
  /** The words of the action of a group: its progress while it runs. */
  const label = (batch: PublishBatch, idle: string) =>
    run.running?.batch === batch ? `Đang xuất bản ${run.running.done}/${run.running.total}…` : idle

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
                  title={`${lost.length} ván không còn video`}
                  gaps="Kênh đã ẩn hoặc xoá video nên không ghi thêm được tướng; trận vẫn có kết quả."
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
        {publish.error && (
          <p className="type-body text-destructive" role="alert">
            {tournamentError(publish.error)}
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
