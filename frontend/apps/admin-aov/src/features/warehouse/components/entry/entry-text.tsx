import { ITEM_STATS } from "@aov/ui/lib/item-description"
import type { ItemContent, WarehouseStat } from "@aov/ui/lib/warehouse-content"
import type { PartProps } from "./entry-content"
import { EntryPart } from "@/components/entry-part"
import { WarehouseDescription } from "./warehouse-description"
import {
  LanguagePicker,
  ReferenceLanguage,
  baseLanguage,
  languageName,
  pickDisplayLanguage,
  translationProgress,
} from "./warehouse-translation-panel"
import { WarehouseTranslations } from "./warehouse-translations"

const NAMED = new Set(ITEM_STATS.map((stat) => stat.code))

/** The name and the description in one language, picked right beside them, with another language to translate from. */
export function EntryText({
  armory,
  entry,
  change,
  partProps,
  language: asked,
  onLanguage,
  onChange,
  onPart,
}: PartProps) {
  const { kind, locale } = armory
  const { translations } = entry.content
  const { stats = [], shopPositions = [] } = entry.content as Partial<ItemContent> & { stats?: WarehouseStat[] }
  const language = asked || pickDisplayLanguage(translations, locale)
  // The app names the stats players know in every language; only the others, and those named by hand, are written here.
  const statKeys = stats
    .map((stat) => stat.key)
    .filter((key) => key && (!NAMED.has(key) || translations.some((text) => text.statLabels?.[key])))
  const variantKeys = [...new Set(shopPositions.flatMap((position) => position.variant ?? []))]
  const text = translations.find((translation) => translation.locale === language)
  return (
    <EntryPart
      title="Tên và mô tả"
      action={
        <LanguagePicker
          translations={translations}
          value={language}
          onChange={onLanguage}
          progress={(target) =>
            translationProgress(translations, baseLanguage(translations), target, {
              summary: true,
              statKeys,
              variantKeys,
            })
          }
          onEdit={
            onChange &&
            ((next) => {
              onLanguage(next)
              onPart("translations")
            })
          }
        />
      }
      {...partProps("translations")}
      form={() => (
        <ReferenceLanguage translations={translations} editing={language}>
          <WarehouseTranslations
            value={translations}
            onChange={(next) => change({ translations: next })}
            locale={language}
            fixedLanguage
            showEffects={kind === "items"}
            statKeys={statKeys}
            variantKeys={variantKeys}
          />
        </ReferenceLanguage>
      )}
    >
      {text ? (
        <WarehouseDescription text={text} />
      ) : (
        <p className="type-meta">Chưa có bản dịch {languageName(language)}.</p>
      )}
    </EntryPart>
  )
}
