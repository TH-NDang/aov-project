import { useState, type ReactNode } from "react"
import { ArcanaPagePeek } from "@aov/ui/components/arcana-page-card"
import { Button } from "@aov/ui/components/button"
import { EntityReferencePopover } from "@aov/ui/components/entity-reference-popover"
import { arcanaPageLevel, arcanaPageTotals } from "@aov/ui/lib/arcana-totals"
import { itemFits } from "@aov/ui/lib/build-items"
import { enchantmentBranches } from "@aov/ui/lib/hero-builds"
import { ToolSheet } from "@/components/tool-sheet"
import { BuildArcanaPage } from "./build-arcana-page"
import { BuildEnchantmentSet } from "./build-enchantment-set"
import { referenceName, type BuildKind, type BuildReferences } from "./build-references"
import { withItem, type BuildDraft } from "./builds-model"
import { ReferenceIcon, ReferencePicker } from "./reference-picker"
import "./build-pieces.css"

/** What is being chosen on a screen of its own, from what the build held when it opened. */
type OpenPart = "enchantments" | "arcana"

const PARTS: Record<OpenPart, string> = { enchantments: "Phù hiệu", arcana: "Bảng ngọc" }

/**
 * What a build is made of: the items in buying order, the spell, the enchantments with the side slots apart, and the
 * arcana page where the hero's builds have one. Pressing a piece changes it; a reader sees its card instead.
 */
export function BuildPieces({
  name,
  draft,
  references,
  withArcana,
  onChange,
}: {
  /** Which build it is, for the title of what opens. */
  name: string
  draft: BuildDraft
  references: BuildReferences
  withArcana: boolean
  /** None for a reader. `part` says what changed. */
  onChange?: (to: (draft: BuildDraft) => BuildDraft, part: string) => void
}) {
  const [opened, setOpened] = useState<OpenPart | null>(null)
  const enchantments = enchantmentBranches(draft.enchantments.map((id, index) => ({ slot: index + 1, id })))
  const spell = references.lookup("spell", draft.spellId)
  /** What the other item slots hold, beside which a slot's item must fit. */
  const held = (slot: number) =>
    draft.items.map((id, at) => (id && at !== slot ? { group: references.itemGroup(id) } : null))
  const emblems = (
    <>
      {enchantments.main.map(({ slot, id }) => (
        <Piece key={slot} kind="enchantment" id={id} references={references} still={!!onChange} />
      ))}
      <span className="bpc-split" aria-hidden="true" />
      {enchantments.side.map(({ slot, id }) => (
        <Piece key={slot} kind="enchantment" id={id} references={references} still={!!onChange} />
      ))}
    </>
  )
  return (
    <dl className="bpc-parts">
      <Part name="Trang bị">
        {draft.items.map((id, slot) => (
          <span key={slot} className="bpc-slot">
            {onChange ? (
              <ReferencePicker
                kind="item"
                value={id}
                references={references}
                label={`Trang bị ô ${slot + 1}`}
                // No second pair of boots, jungle or support item beside the other slots, by the shared build rules;
                // one that stands in another slot trades places.
                filter={(entity) =>
                  draft.items.includes(entity.id) || itemFits(held(slot), { group: references.itemGroup(entity.id) })
                }
                noteOf={(entity) => {
                  const at = draft.items.indexOf(entity.id)
                  return at < 0 || at === slot ? undefined : `Ô ${at + 1}`
                }}
                onChange={(next) => onChange((now) => withItem(now, slot, next), `trang bị ô ${slot + 1}`)}
              />
            ) : (
              <Piece kind="item" id={id} references={references} />
            )}
            <span aria-hidden="true" className="bpc-order">
              {slot + 1}
            </span>
          </span>
        ))}
      </Part>
      <Part name="Phụ trợ">
        {onChange ? (
          <ReferencePicker
            kind="spell"
            value={draft.spellId}
            references={references}
            label="Phụ trợ"
            onChange={(spellId) => onChange((now) => ({ ...now, spellId }), "phụ trợ")}
          />
        ) : (
          <Piece kind="spell" id={draft.spellId} references={references} />
        )}
        <span className="type-label">{draft.spellId ? referenceName(spell) : "Chưa xác định"}</span>
      </Part>
      <Part name="Phù hiệu">
        {onChange ? (
          <button
            type="button"
            className="bpc-open"
            aria-label={`Đổi phù hiệu của ${name}`}
            onClick={() => setOpened("enchantments")}
          >
            {emblems}
          </button>
        ) : (
          emblems
        )}
      </Part>
      {(withArcana || !!onChange) && (
        <Part name="Bảng ngọc">
          <ArcanaPage
            name={name}
            draft={draft}
            references={references}
            onOpen={onChange && (() => setOpened("arcana"))}
          />
        </Part>
      )}
      {opened && onChange && (
        <PartSheet
          title={`${PARTS[opened]}, ${name}`}
          part={opened}
          draft={draft}
          references={references}
          onClose={(next) => {
            setOpened(null)
            if (JSON.stringify(next[opened]) !== JSON.stringify(draft[opened]))
              onChange((now) => ({ ...now, [opened]: next[opened] }), PARTS[opened].toLocaleLowerCase("vi"))
          }}
        />
      )}
    </dl>
  )
}

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="bpc-part">
      <dt className="type-meta">{name}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/** One piece in its socket. Its card opens from it unless it stands `still`, inside a button that does something else. */
export function Piece({
  kind,
  id,
  references,
  still = false,
  className = kind === "item" || kind === "spell" ? "size-11" : "size-10",
}: {
  kind: BuildKind
  id: string | null
  references: BuildReferences
  still?: boolean
  className?: string
}) {
  const entity = references.lookup(kind, id)
  const opens = !!entity && !still
  const icon = <ReferenceIcon kind={kind} id={id} references={references} className={className} untitled={opens} />
  if (!opens) return icon
  const name = referenceName(entity)
  return (
    <EntityReferencePopover
      entity={entity}
      locale="vi-VN"
      context="admin"
      resolveIcon={references.resolveIcon}
      label={name}
    >
      <button type="button" aria-label={name} className="bpc-card">
        {icon}
      </button>
    </EntityReferencePopover>
  )
}

/** The page's level ring, as in the game, whose card shows what the page gives in all, then its stones and how many. */
function ArcanaPage({
  name,
  draft,
  references,
  onOpen,
}: {
  name: string
  draft: BuildDraft
  references: BuildReferences
  onOpen?: () => void
}) {
  const page = draft.arcana.flatMap((entry) => (entry.arcanaId ? [{ id: entry.arcanaId, count: entry.quantity }] : []))
  if (!draft.arcana.length)
    return onOpen ? (
      <Button type="button" variant="ghost" size="sm" className="-ml-2 text-muted-foreground" onClick={onOpen}>
        Thêm bảng ngọc
      </Button>
    ) : (
      <span className="type-meta">Chưa có</span>
    )
  const stones = draft.arcana.map((entry, index) => (
    <span key={index} className="bpc-stone">
      <Piece kind="arcana" id={entry.arcanaId} references={references} still={!!onOpen} />
      <span className="type-meta tabular-nums">{entry.quantity}</span>
    </span>
  ))
  return (
    <div className="bpc-page">
      <ArcanaPagePeek
        level={arcanaPageLevel(page, (id) => references.arcana(id)?.tier)}
        totals={arcanaPageTotals(page, (id) => references.arcana(id)?.stats)}
        pieces={page.map(({ id, count }) => {
          const entity = references.lookup("arcana", id)
          return {
            key: id,
            name: entity ? referenceName(entity) : "Không còn trong danh mục",
            entity,
            count,
            stats: references.arcana(id)?.stats,
          }
        })}
        resolveIcon={references.resolveIcon}
        peek={(piece, face) =>
          piece.entity ? (
            <EntityReferencePopover
              entity={piece.entity}
              locale="vi-VN"
              context="admin"
              resolveIcon={references.resolveIcon}
              label={piece.name}
            >
              <button type="button" aria-label={`${piece.name} ×${piece.count}`} className="bpc-card">
                {face}
              </button>
            </EntityReferencePopover>
          ) : null
        }
        locale="vi-VN"
        className="self-start [--aov-arcana-ring-size:42px]"
      />
      {onOpen ? (
        <button type="button" className="bpc-open" aria-label={`Đổi bảng ngọc của ${name}`} onClick={onOpen}>
          {stones}
        </button>
      ) : (
        <span className="bpc-stones">{stones}</span>
      )}
    </div>
  )
}

/** The enchantments or the arcana page of one build. Closing the sheet keeps what was chosen in it. */
function PartSheet({
  title,
  part,
  draft,
  references,
  onClose,
}: {
  title: string
  part: OpenPart
  draft: BuildDraft
  references: BuildReferences
  onClose: (next: BuildDraft) => void
}) {
  const [next, setNext] = useState(draft)
  return (
    <ToolSheet title={title} open onClose={() => onClose(next)}>
      <div className="pt-3">
        {part === "enchantments" ? (
          <BuildEnchantmentSet
            value={next.enchantments}
            onChange={(enchantments) => setNext((now) => ({ ...now, enchantments }))}
          />
        ) : (
          <BuildArcanaPage
            value={next.arcana}
            references={references}
            onChange={(arcana) => setNext((now) => ({ ...now, arcana }))}
          />
        )}
      </div>
      <Button type="button" className="mt-2" onClick={() => onClose(next)}>
        Xong
      </Button>
    </ToolSheet>
  )
}
