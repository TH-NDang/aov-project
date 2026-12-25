import type { ReactNode } from "react"
import { ItemRecipeView } from "@aov/ui/components/warehouse/item-recipe"
import { useSearchParams } from "react-router"
import type {
  ArcanaContent,
  EnchantmentContent,
  ItemContent,
  WarehouseContents,
  WarehouseKind,
} from "@aov/ui/lib/warehouse-content"
import { SubjectVideosPanel } from "../../../videos/subject-videos-panel"
import type { Armory } from "../../api/use-armory"
import type { ArmoryPart } from "../../model/armory-check"
import { ICON_TYPES, VIDEO_KINDS } from "../../model/armory-kinds"
import type { ArmoryEntry } from "../../model/armory-list"
import { armoryLink } from "../../model/armory-location"
import type { SecondaryContent } from "../../model/secondary-content"
import { AdminWarehouseView } from "../catalog/warehouse-view"
import { ItemOldIcons } from "../items/item-old-icons"
import { ItemRecipe } from "../items/item-recipe"
import { SecondaryAttributes } from "../secondary/secondary-attributes"
import { EnchantmentOrder } from "./enchantment-order"
import { EntryFacts } from "./entry-facts"
import { EntryPart } from "@/components/entry-part"
import { EntryText } from "./entry-text"
import { IconButton } from "./icon-button"
import { ItemDetailsForm, ItemPositionsForm, ItemPositionsView, ItemStatsForm, ItemStatsView } from "./item-parts"
import { SecondaryDetailsForm } from "./secondary-details-form"
import { SpellReferencesForm, SpellReferencesView, SpellStatesForm } from "./spell-parts"
import { WarehouseStatsEditor } from "./warehouse-stats-editor"

interface EntryContentProps<K extends WarehouseKind> {
  armory: Armory<K>
  entry: ArmoryEntry<K>
  /** The same entry as players have it now, where the one shown is of a later patch: what differs stands beside it. */
  before?: WarehouseContents[K]
  name: string
  /** The part open for editing; one at a time. */
  part: ArmoryPart | null
  onPart: (part: ArmoryPart | null) => void
  /** None while the entry is only read. */
  onChange?: (patch: Partial<WarehouseContents[K]>) => void
  /** It holds changes the server does not have yet. */
  unsaved: boolean
  /** The language its text is read and written in; empty for the reader's own. */
  language: string
  onLanguage: (language: string) => void
}

/** What an entry is: its picture and facts, then its parts, those read most often on the left. */
export function EntryContent<K extends WarehouseKind>(props: EntryContentProps<K>) {
  const { armory, entry, before, name, part, onPart, onChange } = props
  const { kind } = armory
  const { content } = entry
  // A draft that only translates keeps everything but its words as published.
  const wordsOnly = entry.revision.state === "DRAFT" && entry.revision.cause === "TRANSLATION_UPDATE"
  const editable = (own: ArmoryPart) => !!onChange && (!wordsOnly || own === "translations")
  const partProps = (own: ArmoryPart) => ({
    editing: part === own && editable(own),
    onEdit: editable(own) ? () => onPart(own) : undefined,
    onDone: () => onPart(null),
  })
  const parts: PartProps = {
    ...(props as unknown as EntryContentProps<WarehouseKind>),
    change: onChange as (patch: object) => void,
    partProps,
  }
  const { main, side } = kind === "items" ? itemParts(parts) : secondaryParts(parts)
  return (
    <AdminWarehouseView>
      {wordsOnly && onChange && (
        <p className="type-meta">Bản nháp này chỉ sửa chữ. Xuất bản hoặc hủy nó trước khi sửa phần khác.</p>
      )}
      <div className="are-intro">
        <IconButton
          id={content.iconAssetId}
          name={name}
          semanticType={ICON_TYPES[kind]}
          round={kind !== "items"}
          className="size-16"
          onChange={editable("icon") ? (iconAssetId) => parts.change({ iconAssetId }) : undefined}
          open={part === "icon"}
          onOpenChange={(open) => onPart(open ? "icon" : null)}
        />
        <div className="min-w-0 flex-1">
          <EntryPart name="Phân loại" {...partProps("details")} form={() => detailsForm(parts)}>
            <EntryFacts
              kind={kind}
              content={content}
              before={before}
              metadata={armory.metadata}
              locale={armory.locale}
            />
          </EntryPart>
        </div>
      </div>
      <div className="are-parts" data-editing={(part && part !== "icon" && part !== "details") || undefined}>
        <div className="are-column">
          {main}
          <EntryText {...parts} />
        </div>
        <div className="are-column">
          {side}
          <SubjectVideosPanel kind={VIDEO_KINDS[kind]} id={entry.id} name={name} />
        </div>
      </div>
    </AdminWarehouseView>
  )
}

export interface PartProps extends EntryContentProps<WarehouseKind> {
  change: (patch: object) => void
  partProps: (part: ArmoryPart) => { editing: boolean; onEdit?: () => void; onDone: () => void }
}

function detailsForm({ armory, entry, change, unsaved }: PartProps) {
  const { kind, metadata, locale, rows } = armory
  if (kind === "items")
    return (
      <ItemDetailsForm content={entry.content as ItemContent} onChange={change} locale={locale} categories={metadata} />
    )
  return (
    <SecondaryDetailsForm
      kind={kind}
      content={entry.content as SecondaryContent}
      onChange={change}
      branches={metadata}
      locale={locale}
      order={
        <EnchantmentOrder
          content={entry.content as EnchantmentContent}
          enchantments={rows.map((row) => row.entry as ArmoryEntry<"enchantments">)}
          branches={metadata}
          locale={locale}
          unsaved={unsaved}
        />
      }
    />
  )
}

function itemParts({ armory, entry, before, change, partProps }: PartProps): { main: ReactNode; side: ReactNode } {
  const { metadata: categories, locale } = armory
  const content = entry.content as ItemContent
  const items = armory.rows.map((row) => row.entry as ArmoryEntry<"items">)
  const form = { content, onChange: change, locale }
  return {
    main: (
      <EntryPart title="Chỉ số" {...partProps("stats")} form={() => <ItemStatsForm {...form} items={items} />}>
        <ItemStatsView content={content} before={before as ItemContent | undefined} locale={locale} />
      </EntryPart>
    ),
    side: (
      <>
        <EntryPart
          title="Công thức"
          {...partProps("recipe")}
          form={() => <ItemRecipe itemId={entry.id} items={items} {...form} />}
        >
          <Recipe entry={{ ...entry, content }} items={items} locale={locale} />
        </EntryPart>
        <EntryPart
          title="Vị trí trong cửa hàng"
          {...partProps("positions")}
          form={() => (
            <ItemPositionsForm {...form} entry={{ ...entry, content }} categories={categories} items={items} />
          )}
        >
          <ItemPositionsView content={content} categories={categories} locale={locale} />
        </EntryPart>
        <ItemOldIcons id={entry.id} />
      </>
    ),
  }
}

/** What the item is made from and what is made from it, each opened by a click. */
function Recipe({
  entry,
  items,
  locale,
}: {
  entry: ArmoryEntry<"items">
  items: ArmoryEntry<"items">[]
  locale: string
}) {
  const [, setParams] = useSearchParams()
  const upgrades = items.filter(
    ({ content }) =>
      content.recipeStatus === "VERIFIED" && content.components.some(({ itemId }) => itemId === entry.id),
  )
  return (
    <ItemRecipeView
      content={entry.content}
      items={items}
      upgrades={upgrades}
      locale={locale}
      onView={(item) => setParams((now) => armoryLink(now, { item: item.id }))}
      showStatus
    />
  )
}

function secondaryParts(props: PartProps): { main: ReactNode; side: ReactNode } {
  const { armory, entry, before, change, partProps, language } = props
  const { kind, metadata: branches, locale } = armory
  const content = entry.content as SecondaryContent
  const view = { kind: kind as "arcana" | "spells", content: content as never, branches, locale }
  if (kind === "arcana")
    return {
      main: (
        <EntryPart
          title="Chỉ số"
          {...partProps("stats")}
          form={() => (
            <WarehouseStatsEditor
              stats={(entry.content as ArcanaContent).stats}
              catalog={armory.rows.map((row) => row.entry)}
              locale={locale}
              onChange={(stats) => change({ stats })}
            />
          )}
        >
          <SecondaryAttributes {...view} before={before as SecondaryContent | undefined} part="stats" />
        </EntryPart>
      ),
      side: null,
    }
  if (kind === "enchantments") return { main: null, side: null }
  return {
    main: null,
    side: (
      <div className="are-extras">
        <EntryPart
          title="Trạng thái"
          empty={!content.states?.length}
          {...partProps("states")}
          form={() => (
            <SpellStatesForm content={content} onChange={change} locale={locale} language={language || locale} />
          )}
        >
          <SecondaryAttributes {...view} part="states" />
        </EntryPart>
        <EntryPart
          title="Ảnh tham khảo"
          empty={!content.referenceImages?.length}
          {...partProps("images")}
          form={() => <SpellReferencesForm content={content} onChange={change} />}
        >
          <SpellReferencesView content={content} />
        </EntryPart>
      </div>
    ),
  }
}
