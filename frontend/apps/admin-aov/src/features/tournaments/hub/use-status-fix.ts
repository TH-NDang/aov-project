import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import type { DocumentView, TournamentContent, TournamentStatus } from "@aov/community-contracts"
import { STATUS_LABELS } from "@/features/esports/model/labels"
import { exceptDeletionImpact, tournamentApi, tournamentKeys } from "../api/tournament-api"
import { statusConflict } from "../model/tournament-status"

type Entry = DocumentView<TournamentContent>

/** Gives a tournament the status its own dates say, at once: the message that tells it takes it back. */
export function useStatusFix() {
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: ({ entry, status }: { entry: Entry; status?: TournamentStatus; undoes?: boolean }) =>
      tournamentApi.save("tournaments", entry, { ...entry.content, status }),
    onSuccess: (saved, { entry, undoes }) => {
      void client.invalidateQueries({ queryKey: tournamentKeys.all, predicate: exceptDeletionImpact })
      if (undoes) return
      toast.success(
        `${saved.content.name}: ${STATUS_LABELS[saved.content.status ?? "UNKNOWN"].toLocaleLowerCase("vi")}`,
        {
          description: "Stream đổi theo khi bạn xuất bản lại giải.",
          action: {
            label: "Hoàn tác",
            onClick: () => save.mutate({ entry: saved, status: entry.content.status, undoes: true }),
          },
        },
      )
    },
  })
  return (entry: Entry) => {
    const conflict = statusConflict(entry.content)
    if (conflict && !save.isPending) save.mutate({ entry, status: conflict.status })
  }
}
