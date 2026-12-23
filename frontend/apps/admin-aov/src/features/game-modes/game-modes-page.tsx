import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Download, Plus } from "lucide-react"
import { useLocation, useNavigate, useParams } from "react-router"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { useSession } from "@/app/auth/auth-gate"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { SplitPage, useSplit } from "@/components/split-page"
import { gameModeApi, gameModeKeys, type AdminSummary } from "./game-mode-api"
import { ImportModesDialog } from "./import-modes-dialog"
import { ModeList } from "./mode-list"
import { ModePane } from "./mode-pane"
import { NewModeDialog } from "./new-mode-dialog"

/** The modes of a group in this order, those of the other groups where they were. */
const placed = (modes: AdminSummary[], ids: string[]) => {
  const moved = ids.map((id) => modes.find((mode) => mode.id === id)!)
  return modes.map((mode) => (ids.includes(mode.id) ? moved.shift()! : mode))
}

/** Every game mode in the order readers get them, beside the one being worked on. */
export function GameModesPage() {
  const { modeId = "" } = useParams()
  const { state, search } = useLocation()
  const navigate = useNavigate()
  const client = useQueryClient()
  const { root, split, fits } = useSplit()
  const capabilities = useSession().actor?.capabilities ?? []
  const canWrite = capabilities.includes("gamemode:write")
  const canPublish = capabilities.includes("gamemode:publish")
  const [dialog, setDialog] = useState<"new" | "import" | null>(null)
  const list = useQuery({ queryKey: gameModeKeys.list, queryFn: ({ signal }) => gameModeApi.list(signal) })
  const modes = list.data ?? []

  const place = useMutation({
    mutationKey: ["place-game-modes"],
    // One after another, so that the last order asked for is the one that stays.
    scope: { id: "place-game-modes" },
    mutationFn: (ids: string[]) => gameModeApi.reorder(ids),
    onMutate: async (ids) => {
      await client.cancelQueries({ queryKey: gameModeKeys.list })
      client.setQueryData<AdminSummary[]>(gameModeKeys.list, (now) => now && placed(now, ids))
    },
    onSettled: () =>
      client.isMutating({ mutationKey: ["place-game-modes"] }) === 1 &&
      client.invalidateQueries({ queryKey: gameModeKeys.list }),
  })
  const move = (ids: string[]) => {
    const before = modes.filter((mode) => ids.includes(mode.id)).map((mode) => mode.id)
    place.mutate(ids, {
      onSuccess: () =>
        toast.success("Đã đổi thứ tự trên Wiki.", {
          action: { label: "Hoàn tác", onClick: () => place.mutate(before) },
        }),
    })
  }

  const open = (id: string) => void navigate({ pathname: `/game-modes/${id}`, search }, { replace: split })
  // Beside the list there is always a mode to read: the first one, until another is chosen.
  const first = modes[0]?.id
  useEffect(() => {
    if (first && !modeId && fits()) open(first)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `open` only writes the address.
  }, [first, modeId, fits])
  const back = () =>
    (state as { fromList?: boolean } | null)?.fromList
      ? void navigate(-1)
      : void navigate({ pathname: "/game-modes", search }, { replace: true })

  return (
    <SplitPage
      root={root}
      split={split}
      title="Chế độ chơi"
      within="/game-modes"
      actions={
        canWrite && (
          <div className="ml-auto flex items-center gap-2">
            <Button variant="outline" onClick={() => setDialog("new")}>
              <Plus /> Thêm chế độ
            </Button>
            <PageActionsMenu label="Thao tác với chế độ">
              <DropdownMenuItem onSelect={() => setDialog("import")}>
                <Download /> Nhập từ tệp nguồn
              </DropdownMenuItem>
            </PageActionsMenu>
          </div>
        )
      }
      listLabel="Danh sách chế độ"
      list={
        list.isPending ? (
          <LoadingState className="gml-state" />
        ) : list.isLoadingError ? (
          <ErrorState className="gml-state" error={list.error} onRetry={() => void list.refetch()} />
        ) : !modes.length ? (
          <EmptyState className="gml-state">Chưa có chế độ nào</EmptyState>
        ) : (
          <ModeList modes={modes} current={modeId} beside={split} onPlace={canPublish ? move : undefined} />
        )
      }
      open={!!modeId}
    >
      {modeId && <ModePane key={modeId} id={modeId} summary={modes.find((mode) => mode.id === modeId)} onBack={back} />}
      {dialog === "new" && (
        <NewModeDialog
          onClose={() => setDialog(null)}
          onCreated={(id) => {
            setDialog(null)
            open(id)
          }}
        />
      )}
      {dialog === "import" && (
        <ImportModesDialog
          existing={new Set(modes.map((mode) => mode.code))}
          canPublish={canPublish}
          onClose={() => setDialog(null)}
        />
      )}
    </SplitPage>
  )
}
