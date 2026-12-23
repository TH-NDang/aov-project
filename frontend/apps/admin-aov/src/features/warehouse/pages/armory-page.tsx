import { useEffect, useState, type ReactNode } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { FolderPlus, ListOrdered, Plus } from "lucide-react"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import { warehouseText, type WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { useSession } from "@/app/auth/auth-gate"
import { confirmDiscard } from "@/components/confirm-dialog"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { EmptyState, LoadingState } from "@/components/query-state"
import { SplitPage, useSplit } from "@/components/split-page"
import { useArmory, type Armory } from "../api/use-armory"
import { useArmoryEdits, type ArmoryEdits } from "../api/use-armory-edits"
import { invalidateWarehouseCatalogs, warehouseApi } from "../api/warehouse-api"
import { ArmoryEntry } from "../components/entry/armory-entry"
import { WarehouseOrderPicker } from "../components/entry/warehouse-order-picker"
import { ArmoryList } from "../components/list/armory-list"
import { GroupEditor } from "../components/list/group-editor"
import { NewEntryDialog } from "../components/list/new-entry-dialog"
import { RulesetSelect } from "../components/list/ruleset-select"
import { ShopBoard } from "../components/list/shop-board"
import { readArmoryFilter } from "../model/armory-filter"
import { KIND_NAMES, WIKI_KINDS } from "../model/armory-kinds"
import { armoryLink, BOARD, rowLink } from "../model/armory-location"
import type { WarehouseMetadata } from "../model/warehouse-types"

/** One catalog of the armory: its entries beside the one being worked on, or beside the shop board. */
export function ArmoryPage<K extends WarehouseKind>({ kind }: { kind: K }) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const from = useLocation().state as { fromList?: boolean } | null
  const canWrite = !!useSession().actor?.capabilities.includes(`${WIKI_KINDS[kind]}:write`)
  const { root, split, fits } = useSplit()
  const edits = useArmoryEdits(kind)
  const armory = useArmory(kind, edits)
  const [group, setGroup] = useState<WarehouseMetadata | "new" | null>(null)

  const asked = params.get("item")
  const board = kind === "items" && params.get("view") === BOARD
  const row = armory.rows.find(({ entry }) => entry.id === asked || entry.code === asked)

  // Beside the list there is always an entry to read: the first one, until another is chosen.
  const first = armory.groups[0]?.rows[0]
  const { scope, coming } = armory
  useEffect(() => {
    if (asked || board || !first || !fits()) return
    setParams((now) => rowLink(now, first, { scope, coming }), { replace: true })
  }, [asked, board, first, scope, coming, fits, setParams])

  const back = () =>
    from?.fromList
      ? void navigate(-1)
      : setParams((now) => armoryLink(now, { item: "", view: "", language: "", patch: "" }), { replace: true })

  let opened: ReactNode = null
  if (board)
    opened = armory.pending ? (
      <LoadingState className="m-auto" />
    ) : (
      <ShopBoard
        armory={armory as unknown as Armory<"items">}
        edits={edits as unknown as ArmoryEdits<"items">}
        editable={canWrite}
        narrowed={!!armory.context.q || readArmoryFilter(params).stats.length > 0}
        onBack={back}
      />
    )
  else if (row) opened = <ArmoryEntry key={row.entry.id} armory={armory} row={row} edits={edits} onBack={back} />
  else if (asked)
    opened = armory.pending ? (
      <LoadingState className="m-auto" />
    ) : (
      <EmptyState className="m-auto">Không tìm thấy {KIND_NAMES[kind]} này</EmptyState>
    )
  return (
    <SplitPage
      root={root}
      split={split}
      title="Kho trang bị"
      within={`/${kind}`}
      actions={
        <>
          <RulesetSelect context={armory.context} onChange={(id) => void switchRuleset(id)} />
          {canWrite && (
            <ArmoryActions
              armory={armory}
              onGroup={() => setGroup("new")}
              onCreated={(id) =>
                setParams((now) => armoryLink(now, { item: id, view: "", list: "", q: "", patch: "" }))
              }
            />
          )}
        </>
      }
      listLabel={`Danh sách ${KIND_NAMES[kind]}`}
      list={
        <ArmoryList
          armory={armory as unknown as Armory}
          current={board ? BOARD : row?.entry.id}
          beside={split}
          onEditGroup={canWrite ? setGroup : undefined}
        />
      }
      open={board || !!asked}
    >
      {opened}
      {group && <GroupSheet armory={armory} group={group === "new" ? null : group} onClose={() => setGroup(null)} />}
    </SplitPage>
  )

  async function switchRuleset(id: string) {
    const leave =
      !edits.edits.size ||
      (await confirmDiscard({
        title: "Chuyển bộ quy tắc?",
        description: "Các thay đổi chưa lưu sẽ bị bỏ.",
        confirmLabel: "Bỏ và chuyển",
      }))
    if (!leave) return
    edits.dropAll()
    armory.context.setRuleset(id)
  }
}

function ArmoryActions<K extends WarehouseKind>({
  armory,
  onGroup,
  onCreated,
}: {
  armory: Armory<K>
  onGroup: () => void
  onCreated: (id: string) => void
}) {
  const { kind, locale, metadata, rulesetId } = armory
  const client = useQueryClient()
  const [open, setOpen] = useState<"entry" | "order" | null>(null)
  const branches = [...metadata].sort((a, b) => a.displayOrder - b.displayOrder)
  return (
    <>
      <PageActionsMenu label={`Tạo và sắp xếp ${KIND_NAMES[kind]}`}>
        <DropdownMenuItem disabled={!rulesetId} onSelect={() => setOpen("entry")}>
          <Plus /> Tạo {KIND_NAMES[kind]}
        </DropdownMenuItem>
        {(kind === "items" || kind === "enchantments") && (
          <DropdownMenuItem onSelect={onGroup}>
            <FolderPlus /> {kind === "items" ? "Tạo nhóm trang bị" : "Tạo hệ phù hiệu"}
          </DropdownMenuItem>
        )}
        {kind === "enchantments" && (
          <DropdownMenuItem onSelect={() => setOpen("order")}>
            <ListOrdered /> Thứ tự các hệ
          </DropdownMenuItem>
        )}
      </PageActionsMenu>
      {open === "entry" && (
        <NewEntryDialog
          armory={armory}
          onClose={() => setOpen(null)}
          onCreated={(id) => {
            setOpen(null)
            onCreated(id)
          }}
        />
      )}
      {kind === "enchantments" && (
        <WarehouseOrderPicker
          label="Thứ tự các hệ"
          hideTrigger
          open={open === "order"}
          onOpenChange={(next) => setOpen(next ? "order" : null)}
          items={branches.map((branch) => ({
            id: branch.code,
            name: warehouseText(branch.translations, locale)?.name ?? branch.code,
            iconAssetId: branch.iconAssetId,
            color: enchantmentBranchColor(branch),
          }))}
          onSave={async (codes) => {
            await warehouseApi.reorderBranches(codes.flatMap((code) => branches.find((own) => own.code === code) ?? []))
            await invalidateWarehouseCatalogs(client)
          }}
        />
      )}
    </>
  )
}

/** A shop group or an enchantment branch: its name, colour and pictures. A new one goes to the end. */
function GroupSheet<K extends WarehouseKind>({
  armory: { kind, locale, metadata },
  group,
  onClose,
}: {
  armory: Armory<K>
  group: WarehouseMetadata | null
  onClose: () => void
}) {
  const client = useQueryClient()
  const own = kind === "items" ? "items" : "enchantments"
  return (
    <GroupEditor
      kind={own}
      group={group}
      locale={locale}
      order={Math.max(-1, ...metadata.map((entry) => entry.displayOrder)) + 1}
      onClose={onClose}
      onSave={async (value) => {
        await warehouseApi.saveMetadata(own, value)
        await invalidateWarehouseCatalogs(client)
        onClose()
      }}
    />
  )
}
