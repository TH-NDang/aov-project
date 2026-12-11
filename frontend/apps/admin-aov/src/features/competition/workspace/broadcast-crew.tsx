import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { CrewMember, DocumentView, TournamentContent } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { confirmDiscard } from "@/components/confirm-dialog"
import { tournamentApi, tournamentError, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { CrewEditor, CrewList } from "@/features/tournaments/components/crew-people"
import { MAX_TOURNAMENT_CREW } from "@/features/tournaments/model/crew-model"
import { SideSheet } from "./side-sheet"
import type { Workspace } from "./parts"

/** Who presented, cast and interviewed for the whole tournament; written to its record on save. */
export function BroadcastCrewSheet({
  ws,
  tournament,
  onClose,
}: {
  ws: Workspace
  tournament: DocumentView<TournamentContent>
  onClose: () => void
}) {
  const client = useQueryClient()
  const saved = tournament.content.broadcast ?? []
  const [draft, setDraft] = useState<CrewMember[]>(saved)
  const unchanged = JSON.stringify(draft) === JSON.stringify(saved)
  const save = useMutation({
    mutationFn: () => tournamentApi.save("tournaments", tournament, { ...tournament.content, broadcast: draft }),
    meta: { silent: true, successMessage: "Đã lưu ê-kíp phát sóng." },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: tournamentKeys.all })
      onClose()
    },
  })
  const close = async () => {
    if (
      unchanged ||
      (await confirmDiscard({ title: "Bỏ thay đổi ê-kíp?", description: "Ê-kíp vừa sửa chưa được lưu." }))
    )
      onClose()
  }
  return (
    <SideSheet
      title="Ê-kíp phát sóng"
      about="Người dẫn, bình luận và phỏng vấn của cả giải"
      width="wide"
      onClose={() => void close()}
      footer={
        ws.canEdit && (
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={save.isPending} onClick={() => void close()}>
              Đóng
            </Button>
            <Button type="button" disabled={save.isPending || unchanged} onClick={() => save.mutate()}>
              Lưu
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-4 p-5">
        {ws.canEdit ? (
          <CrewEditor
            value={draft}
            onChange={setDraft}
            people={ws.entry.content.people}
            actorKey={ws.access.actorKey}
            max={MAX_TOURNAMENT_CREW}
            disabled={save.isPending}
          />
        ) : (
          <CrewList
            crew={saved}
            people={ws.entry.content.people}
            actorKey={ws.access.actorKey}
            empty="Chưa ghi nhận ê-kíp phát sóng."
          />
        )}
        {save.error && (
          <p role="alert" className="type-body text-destructive">
            {tournamentError(save.error)}
          </p>
        )}
      </div>
    </SideSheet>
  )
}
