import { useState } from "react"
import { ArrowLeft, Rows3, Undo2 } from "lucide-react"
import { useLocation, useSearchParams } from "react-router"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { recipeConnectionError } from "@aov/ui/lib/item-graph"
import type { ItemContent } from "@aov/ui/lib/warehouse-content"
import { DraftBar } from "@/components/draft-bar"
import { Segmented } from "@/components/segmented"
import { errorMessage } from "@/lib/api/errors"
import { DraftReasonSelect } from "../../../publishing/components/workspace/draft-reason-select"
import type { Armory } from "../../api/use-armory"
import type { ArmoryEdits, ArmoryReason } from "../../api/use-armory-edits"
import { DRAFT_CAUSES } from "../../model/armory-check"
import { armoryLink } from "../../model/armory-location"
import { ItemShopGraph, ItemShopHelp } from "../items/item-shop-graph"
import "./shop-board.css"

/** The shop's three columns, as players read them: what an item starts from, passes through and ends as. */
const COLUMNS = ["Cơ bản", "Nâng cấp", "Hoàn chỉnh"]

/** The shop as it looks in the game. Items are moved and joined here, then every change is sent in one go. */
export function ShopBoard({
  armory,
  edits,
  editable,
  narrowed,
  onBack,
}: {
  armory: Armory<"items">
  edits: ArmoryEdits<"items">
  editable: boolean
  /** The list beside is searched or filtered, so the board marks what it holds. */
  narrowed: boolean
  onBack: () => void
}) {
  const { metadata: categories, locale, rows, groups, coming, ahead } = armory
  const [params, setParams] = useSearchParams()
  const from = useLocation().state as { focus?: string } | null
  const [focus, setFocus] = useState<string | null>(from?.focus ?? null)
  const [extraRows, setExtraRows] = useState(0)
  const asked = params.get("group")
  const category = categories.some(({ code }) => code === asked) ? asked! : (categories[0]?.code ?? "")
  // What a patch took out of the game keeps its old place on record, but is not on the board any more.
  const sold = rows.filter((row) => !row.removed)
  const items = sold.map(({ entry, coming: change }) =>
    ahead && change ? { ...entry, changeKinds: change.kinds } : entry,
  )
  const open = (id: string) =>
    setParams((now) => armoryLink(now, { item: id, view: "" }), { state: { fromList: true } })
  const change = (id: string, next: (content: ItemContent) => Partial<ItemContent>) => {
    const row = sold.find(({ entry }) => entry.id === id)
    if (row?.locked) return void toast.error(`${row.name} đang được sửa ở ${ahead ? "bản đang chơi" : "bản tới"}.`)
    if (row) edits.step(row.entry, { ...row.entry.content, ...next(row.entry.content) })
  }

  function connect(part: string, whole: string) {
    const problem = recipeConnectionError(items, part, whole)
    if (problem) return void toast.error(problem)
    setFocus(whole)
    change(whole, ({ components }) =>
      components.some(({ itemId }) => itemId === part)
        ? {}
        : { recipeStatus: "VERIFIED", components: [...components, { itemId: part, quantity: 1 }] },
    )
  }
  return (
    <div className="shb-page">
      <header className="shb-head">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          data-way-back
          aria-label="Về danh sách"
          title="Về danh sách"
          onClick={onBack}
        >
          <ArrowLeft />
        </Button>
        <h2 className="type-label">Bảng cửa hàng</h2>
        {coming && (
          <Segmented
            label="Bản đang xem"
            value={ahead ? "coming" : "live"}
            options={[
              ["live", "Đang chơi"],
              ["coming", coming.tab],
            ]}
            onChange={(next) =>
              setParams((now) => armoryLink(now, { patch: next === "coming" ? coming.id : "" }), { replace: true })
            }
          />
        )}
        <div className="shb-tools">
          {editable && (
            <Button type="button" variant="outline" size="sm" onClick={() => setExtraRows((count) => count + 2)}>
              <Rows3 /> Thêm hàng
            </Button>
          )}
          <ItemShopHelp />
        </div>
      </header>
      <div className="shb-body" data-item-selection-surface>
        <ItemShopGraph
          columnLabels={COLUMNS}
          items={items}
          categories={categories}
          locale={locale}
          selectedId={focus}
          onFocus={setFocus}
          category={category}
          onCategory={(group) => setParams((now) => armoryLink(now, { group }), { replace: true })}
          onSelect={open}
          editable={editable && !edits.busy}
          matches={narrowed ? new Set(groups.flatMap((group) => group.rows.map((row) => row.entry.id))) : null}
          extraRows={extraRows}
          onExtraRowsChange={setExtraRows}
          onConnect={connect}
          onMove={(id, index, row, column) =>
            change(id, ({ shopPositions }) => ({
              shopPositions: shopPositions.map((place, at) => (at === index ? { ...place, row, column } : place)),
            }))
          }
        />
      </div>
      {edits.edits.size > 0 && <BoardBar armory={armory} edits={edits} />}
    </div>
  )
}

/** Every item changed so far, kept as drafts together and for one reason. */
function BoardBar({ armory: { variants }, edits }: { armory: Armory<"items">; edits: ArmoryEdits<"items"> }) {
  const [reason, setReason] = useState<ArmoryReason>({ cause: "CONTENT_CORRECTION", patchVariantId: null })
  const ordinal = (id: string | null) => variants.find((variant) => variant.id === id)?.rulesetOrdinal ?? -1
  // A patch can be the reason only when it is newer than every item it is given to.
  const [newest] = [...edits.edits.values()]
    .flatMap(({ entry: { revision } }) => (revision.state === "DRAFT" ? [] : revision))
    .sort((a, b) => ordinal(b.effectiveFromPatchVariantId) - ordinal(a.effectiveFromPatchVariantId))
  const save = () =>
    edits.send.mutate(
      { ids: [...edits.edits.keys()], reason },
      {
        onSuccess: (saved) => toast.success(`Đã lưu nháp ${saved.length} trang bị.`),
        onError: (error) => toast.error(errorMessage(error)),
      },
    )
  return (
    <DraftBar
      state={`${edits.edits.size} trang bị chưa lưu`}
      unsaved
      drop={{ label: "Bỏ", onClick: edits.dropAll }}
      why={
        newest && (
          <DraftReasonSelect
            revision={newest}
            variants={variants}
            causes={DRAFT_CAUSES}
            value={reason}
            onChange={setReason}
            disabled={edits.busy}
          />
        )
      }
      disabled={edits.busy}
    >
      {edits.undo && (
        <Button type="button" variant="outline" disabled={edits.busy} onClick={edits.undo}>
          <Undo2 /> Hoàn tác
        </Button>
      )}
      <Button type="button" disabled={edits.busy} onClick={save}>
        {edits.send.isPending ? "Đang lưu…" : "Lưu nháp"}
      </Button>
    </DraftBar>
  )
}
