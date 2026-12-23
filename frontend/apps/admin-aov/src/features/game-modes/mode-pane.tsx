import { useQuery } from "@tanstack/react-query"
import { ErrorState, LoadingState } from "@/components/query-state"
import { gameModeApi, gameModeKeys, type AdminSummary } from "./game-mode-api"
import { ModeEntry } from "./mode-entry"

/** The mode opened from the list. */
export function ModePane({ id, summary, onBack }: { id: string; summary?: AdminSummary; onBack: () => void }) {
  const mode = useQuery({
    queryKey: gameModeKeys.mode(id),
    queryFn: ({ signal }) => gameModeApi.current(id, signal),
    refetchOnWindowFocus: false,
  })
  if (mode.isLoadingError)
    return <ErrorState className="m-auto p-6" error={mode.error} onRetry={() => void mode.refetch()} />
  if (!mode.data) return <LoadingState className="m-auto">Đang mở chế độ…</LoadingState>
  return <ModeEntry mode={mode.data} summary={summary} onBack={onBack} />
}
