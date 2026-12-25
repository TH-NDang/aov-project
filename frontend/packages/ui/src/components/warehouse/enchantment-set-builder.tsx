import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react"
import {
  choosePrimaryBranch,
  chooseSecondaryBranch,
  chooseEnchantment,
  primaryBranch,
  secondaryBranches,
  slotChoices,
  slotEnchantment,
  type EnchantmentSet,
  type SetEnchantment,
} from "@aov/ui/lib/enchantment-set"
import { enchantmentUseFacts, type EnchantmentUse } from "@aov/ui/lib/enchantment-use"
import "./enchantment-set-builder.css"

export interface SetBuilderBranch {
  code: string
  name: string
  color: string
  suitability?: string | null
  icon: ReactNode
}

export interface SetBuilderEnchantment extends SetEnchantment {
  name: string
  summary?: string | null
  description?: string | null
  icon: ReactNode
  use?: EnchantmentUse
}

type Text = (vi: string, en: string) => string
type Open = { kind: "branch"; slot: 1 | 4 | 5 } | { kind: "slot"; slot: number } | null
type Focus = { kind: "branch"; code: string } | { kind: "enchantment"; id: string } | null

const ROMAN = ["", "I", "II", "III"]

/**
 * An enchantment set laid out as the game draws it: the primary branch's emblem joined by a line to tiers I and II and
 * the larger centre enchantment of tier III, then two secondary pairs of a branch and its enchantment. A press on a spot
 * opens an arc of what may go there, highest place on top as in the game, with each choice's short label; the panel
 * beside it reads the branch or enchantment last chosen, unless the page reads them itself (`peek`). Without `onChange`
 * it only shows a set.
 */
export function EnchantmentSetBuilder({
  branches,
  enchantments,
  value,
  blank = false,
  onChange,
  text,
  renderText = (body) => body,
  peek,
}: {
  branches: SetBuilderBranch[]
  enchantments: SetBuilderEnchantment[]
  value: EnchantmentSet
  /** Nothing is chosen yet: `value` is what the first choice starts from, and its enchantments show as empty places. */
  blank?: boolean
  onChange?: (next: EnchantmentSet) => void
  text: Text
  /** Draws a description, such as the Wiki's rich text with its links. */
  renderText?: (body: string) => ReactNode
  /**
   * Reads a branch (by code) or an enchantment (by id) outside the set, such as on a card: what its button takes to show
   * it and do what a press does. The choices of a spot are gone once one is picked, so the spot is marked `data-peek-at`
   * for a card to hold to. The set then draws no panel of its own.
   */
  peek?: (piece: string, press: () => void) => ButtonHTMLAttributes<HTMLButtonElement>
}) {
  const [open, setOpen] = useState<Open>(null)
  const [focus, setFocus] = useState<Focus>(null)
  const root = useRef<HTMLElement>(null)
  const codes = branches.map((branch) => branch.code)
  const branchOf = (code: string | null | undefined) => branches.find((branch) => branch.code === code)
  const entryOf = (slot: number) => slotEnchantment(value, slot, enchantments) as SetBuilderEnchantment | undefined
  const primary = branchOf(primaryBranch(value, enchantments))
  const editable = !!onChange
  const pressing = (piece: string | undefined, press: () => void) =>
    peek && piece ? peek(piece, press) : { onClick: press }

  // An open arc closes on a press elsewhere or on Escape.
  useEffect(() => {
    if (!open) return
    // The choices of a place at the foot of the screen would stand below it.
    root.current?.querySelector(".esb-spot[data-open] > .esb-arc")?.scrollIntoView({ block: "nearest" })
    const away = (event: PointerEvent) => {
      if (!(event.target as Element).closest?.(".esb-spot[data-open]")) setOpen(null)
    }
    const escape = (event: KeyboardEvent) => event.key === "Escape" && setOpen(null)
    document.addEventListener("pointerdown", away)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", away)
      document.removeEventListener("keydown", escape)
    }
  }, [open])

  const toggle = (next: NonNullable<Open>) =>
    setOpen((current) => (current && current.kind === next.kind && current.slot === next.slot ? null : next))

  const tone = (code: string | null | undefined) =>
    ({ "--esb-tone": branchOf(code)?.color ?? "var(--aov-accent, #d6ad57)" }) as CSSProperties

  /** One round spot: a branch emblem or an enchantment, with its arc of choices when open. */
  const spot = ({
    key,
    label,
    icon,
    tier,
    center = false,
    emblem = false,
    color,
    opened,
    choices,
    piece,
    onPress,
    edge,
  }: {
    key: string
    label: string
    icon: ReactNode | null
    tier?: number
    center?: boolean
    emblem?: boolean
    color: string | null | undefined
    opened: boolean
    choices: ReactNode
    /** What the spot holds, for the page to read. */
    piece: string | undefined
    onPress: () => void
    edge?: "start" | "end"
  }) => (
    <div
      key={key}
      className="esb-spot"
      data-open={opened || undefined}
      data-edge={edge}
      data-peek-at=""
      style={tone(color)}
    >
      <button
        type="button"
        className="esb-node"
        data-center={center || undefined}
        data-emblem={emblem || undefined}
        data-empty={icon ? undefined : ""}
        aria-label={label}
        aria-expanded={editable ? opened : undefined}
        {...pressing(piece, onPress)}
      >
        <span className="esb-node-art">{icon ?? (blank && <span className="esb-plus" aria-hidden />)}</span>
        {tier ? <span className="esb-tier">{ROMAN[tier]}</span> : null}
      </button>
      {opened && (
        <div className="esb-arc" role="group" aria-label={label}>
          {choices}
        </div>
      )}
    </div>
  )

  const branchChoices = (slot: 1 | 4 | 5) => {
    const allowed = slot === 1 ? codes : secondaryBranches(value, enchantments, codes)
    const current = slot === 1 ? primary?.code : entryOf(slot)?.branchCode
    return branches
      .filter((branch) => allowed.includes(branch.code))
      .map((branch) => (
        <button
          key={branch.code}
          type="button"
          className="esb-choice"
          aria-pressed={!blank && branch.code === current}
          style={tone(branch.code)}
          {...pressing(branch.code, () => {
            setFocus({ kind: "branch", code: branch.code })
            setOpen(null)
            if (!onChange || (branch.code === current && !blank)) return
            onChange(
              slot === 1
                ? choosePrimaryBranch(value, branch.code, enchantments, codes)
                : chooseSecondaryBranch(value, slot, branch.code, enchantments),
            )
          })}
        >
          <span className="esb-choice-art">{branch.icon}</span>
          <span className="esb-choice-label">{branch.name}</span>
        </button>
      ))
  }

  const enchantmentChoices = (slot: number) =>
    // The game lists a tier's enchantments from the highest place down.
    [...(slotChoices(value, slot, enchantments) as SetBuilderEnchantment[])].reverse().map((entry) => (
      <button
        key={entry.id}
        type="button"
        className="esb-choice"
        aria-pressed={!blank && entry.id === value[slot - 1]}
        {...pressing(entry.id, () => {
          setFocus({ kind: "enchantment", id: entry.id })
          setOpen(null)
          if (onChange && (blank || entry.id !== value[slot - 1]))
            onChange(chooseEnchantment(value, slot, entry.id, enchantments))
        })}
      >
        <span className="esb-choice-art">{entry.icon}</span>
        <span className="esb-choice-label">{entry.summary || entry.name}</span>
      </button>
    ))

  const enchantmentSpot = (slot: number, edge?: "start" | "end") => {
    const entry = entryOf(slot)
    const held = blank ? undefined : entry
    const label =
      slot <= 3
        ? text(`Phù hiệu chính bậc ${ROMAN[slot]}`, `Primary tier ${ROMAN[slot]}`)
        : text(`Phù hiệu phụ ${slot - 3}`, `Secondary ${slot - 3}`)
    return spot({
      key: `slot-${slot}`,
      label: held ? `${label}: ${held.name}` : label,
      icon: held?.icon ?? null,
      tier: entry?.tier ?? (slot <= 3 ? slot : undefined),
      center: slot === 3,
      color: entry?.branchCode ?? (slot <= 3 ? primary?.code : undefined),
      opened: open?.kind === "slot" && open.slot === slot,
      choices: enchantmentChoices(slot),
      edge,
      piece: held?.id,
      onPress: () => {
        if (held) setFocus({ kind: "enchantment", id: held.id })
        if (editable) toggle({ kind: "slot", slot })
      },
    })
  }

  const branchSpot = (slot: 1 | 4 | 5, edge?: "start" | "end") => {
    const code = slot === 1 ? primary?.code : entryOf(slot)?.branchCode
    const branch = branchOf(code)
    return spot({
      key: `branch-${slot}`,
      label:
        (slot === 1 ? text("Hệ chính", "Primary branch") : text(`Hệ phụ ${slot - 3}`, `Secondary branch ${slot - 3}`)) +
        (branch ? `: ${branch.name}` : ""),
      icon: branch?.icon ?? null,
      emblem: true,
      color: code,
      opened: open?.kind === "branch" && open.slot === slot,
      choices: branchChoices(slot),
      edge,
      piece: branch?.code,
      onPress: () => {
        if (branch) setFocus({ kind: "branch", code: branch.code })
        if (editable) toggle({ kind: "branch", slot })
      },
    })
  }

  const line = (code: string | null | undefined, key: string) => (
    <span key={key} className="esb-line" style={tone(code)} aria-hidden />
  )

  const focused =
    focus?.kind === "enchantment"
      ? enchantments.find((entry) => entry.id === focus.id)
      : focus?.kind === "branch"
        ? undefined
        : blank
          ? undefined
          : (entryOf(1) ?? undefined)
  const focusedBranch =
    focus?.kind === "branch" ? branchOf(focus.code) : focused ? branchOf(focused.branchCode) : primary

  return (
    // The shell measures the room the set has, so the set itself can change layout by it.
    <div className="esb-shell">
      <section
        ref={root}
        className="esb"
        data-blank={blank || undefined}
        data-bare={peek ? "" : undefined}
        style={tone(primary?.code)}
        aria-label={text("Bộ phù hiệu", "Enchantment set")}
      >
        <div className="esb-stage">
          <div className="esb-row">
            {branchSpot(1, "start")}
            {line(primary?.code, "l1")}
            {enchantmentSpot(1)}
            {line(primary?.code, "l2")}
            {enchantmentSpot(2)}
            {line(primary?.code, "l3")}
            {enchantmentSpot(3, "end")}
          </div>
          <div className="esb-row esb-row-side">
            <div className="esb-pair">
              {branchSpot(4, "start")}
              {line(entryOf(4)?.branchCode, "l4")}
              {enchantmentSpot(4)}
            </div>
            <div className="esb-pair">
              {branchSpot(5)}
              {line(entryOf(5)?.branchCode, "l5")}
              {enchantmentSpot(5, "end")}
            </div>
          </div>
        </div>
        {!peek && (
          <aside className="esb-panel" aria-live="polite" style={tone(focusedBranch?.code)}>
            {focus?.kind === "branch" && focusedBranch ? (
              <div className="esb-panel-branch">
                <span className="esb-panel-emblem">{focusedBranch.icon}</span>
                <strong>{focusedBranch.name}</strong>
                {focusedBranch.suitability && (
                  <p>
                    <span>{text("Thích hợp:", "Suits:")}</span> {focusedBranch.suitability}
                  </p>
                )}
              </div>
            ) : focused ? (
              <>
                <div className="esb-panel-head">
                  <span className="esb-panel-art">
                    {focused.icon}
                    <span className="esb-tier">{ROMAN[focused.tier]}</span>
                  </span>
                  <span>
                    <strong>{focused.name}</strong>
                    <small>{branchOf(focused.branchCode)?.name}</small>
                    {focused.summary && <span className="esb-panel-summary">{focused.summary}</span>}
                  </span>
                </div>
                {/* Everything at once: how it is used, then what it does. */}
                <div className="esb-panel-body">
                  {enchantmentUseFacts(focused.use ?? {}, text).length > 0 && (
                    <dl>
                      {enchantmentUseFacts(focused.use ?? {}, text).map((fact) => (
                        <div key={fact.key}>
                          <dt>{fact.label}</dt>
                          <dd>{fact.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {focused.description && <div>{renderText(focused.description)}</div>}
                </div>
              </>
            ) : (
              <p className="esb-panel-empty">{text("Chọn một phù hiệu để xem.", "Pick an enchantment to read it.")}</p>
            )}
          </aside>
        )}
      </section>
    </div>
  )
}
