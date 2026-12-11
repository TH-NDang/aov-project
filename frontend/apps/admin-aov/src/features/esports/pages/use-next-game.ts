import { useState } from "react"
import { useLocation, useNavigate } from "react-router"
import { useQueryClient } from "@tanstack/react-query"
import { confirmDiscard } from "@/components/confirm-dialog"
import { tournamentGamesQuery, useActorKey } from "../data/use-esports-data"
import { boardPartWord, isBoardPart, nextPlace, recordingBoard, type BoardPart } from "../model/recording-board"
import { recordingYear } from "../model/recording-eras"
import { recordingPath } from "./esports-shell"
import type { Studio } from "./match-studio"

const partIn = (state: unknown): BoardPart | null => {
  const part = (state as { part?: unknown } | null)?.part
  return typeof part === "string" && isBoardPart(part) ? part : null
}

/**
 * The way on to the next game of the tournament that lacks something, in this match or a later one: what a complete
 * record needs, or the one part the recording board was narrowed to when the match was opened from it.
 */
export function useNextGame(studio: Studio) {
  const { series, records, tournament, games, recording, say } = studio
  const navigate = useNavigate()
  const { state } = useLocation()
  const client = useQueryClient()
  const actorKey = useActorKey()
  const [pending, setPending] = useState(false)
  const part = partIn(state)
  const word = part && boardPartWord(part)

  const go = async () => {
    setPending(true)
    try {
      const all = await client.fetchQuery(tournamentGamesQuery(actorKey, tournament.id))
      const board = recordingBoard({
        series: records,
        // What is on the desk may be newer than what the list was read with.
        games: [...all.filter(({ content }) => content.seriesId !== series.id), ...games],
        year: recordingYear(tournament.content),
        now: Date.now(),
      })
      const number = recording.missing ?? recording.focused?.number ?? 0
      const place = nextPlace(board, part, { seriesId: series.id, number })
      if (!place) return say(word ? `Không còn ván nào khác thiếu ${word}.` : "Không còn ván nào khác còn thiếu.")
      if (place.record.id === series.id) {
        if (place.gameId === null) return studio.chooseMissing(place.number)
        const step = studio.progressOf[place.gameId]?.steps.find(({ id }) => id === place.step)
        return step ? studio.openStep(place.gameId, step) : studio.chooseGame(place.gameId)
      }
      const left =
        !studio.unsaved() ||
        (await confirmDiscard({
          title: "Bỏ chữ vừa gõ?",
          description: "Chữ vừa gõ ở trận này chưa được lưu.",
          confirmLabel: "Bỏ chữ vừa gõ",
        }))
      if (!left) return
      // Back returns to where the recording began, however many games were gone through.
      const to = recordingPath(tournament.id, place.record.id, { game: place.gameId, step: place.step, edit: true })
      void navigate(to, { replace: true, state })
    } catch {
      say("Chưa đọc được các ván của giải. Thử lại sau.")
    } finally {
      setPending(false)
    }
  }
  return { pending, label: word ? `thiếu ${word}` : "còn thiếu", go }
}
