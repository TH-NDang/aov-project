import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { DocumentView, GameContent } from "@aov/community-contracts"
import { confirmAction } from "@/components/confirm-dialog"
import { publishGames } from "@/features/esports/data/match-publishing"
import { commonGaps, publishRows, type PublishRow } from "@/features/esports/model/match-publishing"
import { recordingYear } from "@/features/esports/model/recording-eras"
import { videoExcused } from "@/features/esports/model/recording-progress"
import { tournamentApi, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { gameFieldWords } from "@/features/tournaments/model/game-field-words"
import type { Workspace } from "./parts"
import { publishRunOf, updatePublishRun, usePublishRun, type PublishBatch, type PublishFailure } from "./publish-run"

/** A bulk publication: the tournament it belongs to, its group and its games in the order they go out. */
type PublishOrder = { owner: string; batch: PublishBatch; entries: DocumentView<GameContent>[] }

/** A label inside a sentence: its first letter small, unless it is a short form such as MVP. */
export const inSentence = (label: string) =>
  /^\p{Lu}\p{Ll}/u.test(label) ? label.charAt(0).toLocaleLowerCase("vi") + label.slice(1) : label

/**
 * The games of a tournament by how far they are from being public, and the one action that publishes a group of them.
 * A run goes on while another step is open; its progress stands on the action that started it.
 */
export function useGamePublishing(ws: Workspace) {
  const client = useQueryClient()
  const tournamentId = ws.entry.id
  const run = usePublishRun(tournamentId)
  const games = ws.games
  const year = recordingYear(ws.entry.content.tournament)
  const videosLost = !!ws.entry.content.tournament.videosLost
  const excused = new Set(
    ws.series.filter(({ content }) => videoExcused(content, year, videosLost)).map(({ id }) => id),
  )
  const rows = games ? publishRows(games, year, ({ seriesId }) => excused.has(seriesId)) : []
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

  return {
    games,
    ready,
    partial,
    blocked,
    lost,
    published,
    publishable,
    run,
    failures,
    busy,
    error: publish.error,
    start,
    label,
  }
}
