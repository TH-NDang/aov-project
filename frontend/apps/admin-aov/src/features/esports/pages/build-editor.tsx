import { useEffect, useId, useMemo, useRef, useState } from "react"
import type { BuildRole, BuildRoles, BuildStep, ItemCategory, Participant, Selection } from "@aov/community-contracts"
import { TriangleAlert } from "lucide-react"
import { Checkbox } from "@aov/ui/components/checkbox"
import { formatClock } from "@/lib/clock"
import { BuildPath, type OpenPart } from "../components/game/build-path"
import { BuildStepMenu, type ApplyEdit } from "../components/game/build-step-menu"
import {
  BUILD_REFUSALS,
  addItem,
  buildOf,
  buildProblems,
  buildRole,
  editBuild,
  itemKey,
  itemName,
  refused,
  seenItems,
  setRole,
  type BuildRefusal,
  type ItemIndex,
} from "../model/build"
import { shopTabs, startTab } from "../model/item-shop"
import { suggested, type PartSuggestions } from "../model/suggestions"

/** Finished items suggested at most, above the path. */
const SUGGESTED_ITEMS = 8
/** The tier of a finished item, the only one suggested. */
const FINISHED_TIER = 3

/**
 * The items a player built, in the order they were bought, each for the build itself or for protection, with no time
 * needed. Every edit is a change to the list the player has when it is saved; while nobody wrote one, the items an older
 * record saw on the player at the end of the game stand in it as built, and the first edit writes them down.
 */
export function BuildEditor({
  participant,
  index,
  roles,
  categories,
  suggestions,
  duration,
  nowGame,
  stamp,
  inline,
  onStamp,
  onSeekGame,
  onEdit,
}: {
  participant: Participant
  index: ItemIndex
  /** The role last recorded for each item, for this hero first: what an added item is bought for unless changed. */
  roles?: BuildRoles
  /** The groups of the game's shop, which the catalogue is browsed by. */
  categories?: ItemCategory[]
  /** What the hero is likely to take; those the path holds already are left out. */
  suggestions?: PartSuggestions
  /** How long the game lasted, when known. */
  duration?: number | null
  /** The game second the video is at, when a synced video plays beside the editor. */
  nowGame?: number | null
  /** Items are added with the time of the video; kept by the panel, so it holds from one player to the next. */
  stamp: boolean
  /** The catalogue opens under its list, on a screen without room beside it. */
  inline?: boolean
  onStamp: (stamp: boolean) => void
  onSeekGame?: (gameSecond: number) => void
  /** Writes an edit; `text` says what it did, without the player. */
  onEdit: (change: (participant: Participant) => Participant, text: string) => void
}) {
  const build = useMemo(() => buildOf(participant, duration, index), [participant, duration, index])
  const problems = useMemo(() => buildProblems(build.steps, duration, index), [build.steps, duration, index])
  const seen = useMemo(
    () => seenItems(participant, duration, build.steps, index),
    [participant, duration, build.steps, index],
  )
  const tabs = useMemo(() => shopTabs(index, categories), [index, categories])
  const shop = useMemo(
    () => (tabs.length ? { tabs, start: startTab(tabs, build.steps, participant.lane, index) } : undefined),
    [tabs, build.steps, participant.lane, index],
  )
  const offered = useMemo(() => {
    if (!suggestions) return undefined
    const held = new Set(build.steps.map((step) => itemKey(step.item, index)))
    const items = suggested(
      suggestions.part,
      index.items,
      SUGGESTED_ITEMS,
      (_, item) => item.tier === FINISHED_TIER && !held.has(item.id),
    )
    return { source: suggestions.source, items }
  }, [suggestions, build.steps, index])
  const [open, setOpen] = useState<OpenPart | null>(null)
  const stampId = useId()
  const root = useRef<HTMLElement>(null)
  const focusNext = useRef<string | null>(null)
  // Before the game starts and after it ended the video shows no moment of it.
  const now = nowGame && (duration == null || nowGame <= duration) ? nowGame : null

  // The item a menu was opened on is gone once it went into another or was taken out, and the focus with it.
  useEffect(() => {
    if (focusNext.current == null) return
    const items = [...(root.current?.querySelectorAll<HTMLElement>("[data-item]") ?? [])]
    const next = items.find((item) => item.dataset.item === focusNext.current)
    focusNext.current = null
    ;(next ?? root.current?.querySelector<HTMLElement>("[data-add]"))?.focus({ preventScroll: true })
  })

  const edit: ApplyEdit = (change, text) => {
    const next = editBuild(participant, duration, change, index)
    if (refused(next)) return next
    if (next === participant) return null
    onEdit((current) => {
      const result = editBuild(current, duration, change, index)
      return refused(result) ? current : result
    }, text)
    return null
  }
  // An item added now is given the second the video is at, while that is asked for.
  const stampAt = stamp ? now : null
  const pick = (item: Selection, seenAt: number | null, replaces: Selection[] = []): BuildRefusal | null => {
    const name = itemName(item, index)
    const id = index.find(item)?.id ?? item.id
    const remembered = id ? roles?.items[id] : undefined
    const role: BuildRole = remembered ?? "CORE"
    const sold = replaces.map((gone) => itemName(gone, index))
    const done = [
      `Đã thêm ${name}`,
      sold.length ? `bán ${sold.join(" và ")} để lấy` : null,
      remembered === "PROTECTIVE" ? "bảo hộ như lần ghi trước" : null,
    ]
    return edit(
      (steps) => addItem(steps, item, role, index, seenAt ?? stampAt, replaces),
      done.filter(Boolean).join(", "),
    )
  }
  const changeRole = (step: BuildStep, role: BuildRole) => {
    const key = itemKey(step.item, index)
    const name = itemName(step.item, index)
    edit((steps) => setRole(steps, key, role, index), `${name} là đồ ${buildRole(role).label.toLowerCase()}`)
  }
  const stampBox = now != null && (
    <label
      htmlFor={stampId}
      data-keep-catalogue
      className="ml-auto flex items-center gap-2 text-xs text-muted-foreground"
      title="Món thêm vào nhận thời điểm video đang ở"
      // A press of the words would hand the focus to the box with the label's own click, so they turn it by hand.
      onMouseDown={(event) => event.preventDefault()}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest("button")) return
        event.preventDefault()
        onStamp(!stamp)
      }}
    >
      <Checkbox id={stampId} checked={stamp} onCheckedChange={(checked) => onStamp(checked === true)} />
      Ghi kèm lúc video {formatClock(now)}
    </label>
  )

  return (
    <section ref={root} data-part="equipment" className="@container space-y-4" aria-label="Trang bị">
      <BuildPath
        steps={build.steps}
        index={index}
        problems={new Set(problems.map((problem) => problem.step))}
        seen={seen}
        now={stampAt}
        heading={stampBox}
        inline={inline}
        shop={shop}
        suggestions={offered}
        open={open}
        onOpen={setOpen}
        onClose={(part) => setOpen((current) => (current === part ? null : current))}
        onPick={pick}
        onRole={changeRole}
        menu={(step) => (
          <BuildStepMenu
            step={step}
            steps={build.steps}
            index={index}
            duration={duration}
            nowGame={now}
            stamp={stampAt}
            onSeek={onSeekGame}
            onEdit={edit}
            onClose={(next = "") => {
              focusNext.current = next
              setOpen(null)
            }}
          />
        )}
      />
      {problems.length > 0 && (
        <ul className="space-y-1 text-xs" aria-label="Cần sửa">
          {problems.map(({ step, reason }, position) => (
            <li key={position} className="flex items-center gap-1.5">
              <TriangleAlert size={14} className="shrink-0 text-(--aov-warning)" aria-hidden="true" />
              <span>
                <span className="font-semibold">{itemName(step.item, index)}</span>: {BUILD_REFUSALS[reason]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
