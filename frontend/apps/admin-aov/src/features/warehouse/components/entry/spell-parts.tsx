import { Plus, Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { warehouseText } from "@aov/ui/lib/warehouse-content"
import { NativeSelect } from "@/components/native-select"
import { Field } from "../../../publishing/components/editing/fields"
import { HeroAsset } from "../../../publishing/components/editing/hero-asset"
import type { SecondaryContent } from "../../model/secondary-content"
import { IconButton } from "./icon-button"
import { ReferenceLanguage } from "./warehouse-translation-panel"
import { WarehouseTranslations } from "./warehouse-translations"

type State = NonNullable<SecondaryContent["states"]>[number]

interface SpellPartProps {
  content: SecondaryContent
  onChange: (patch: Partial<SecondaryContent>) => void
}

/** The forms a spell takes, each with its own picture and text, such as the ones an upgrade turns it into. */
export function SpellStatesForm({
  content,
  onChange,
  locale,
  language,
}: SpellPartProps & {
  locale: string
  /** The language being written. */
  language: string
}) {
  const states = content.states ?? []
  const nameOf = (state: State, index: number) =>
    warehouseText(state.translations, locale)?.name || state.key || `Trạng thái ${index + 1}`
  const change = (index: number, patch: Partial<State>) =>
    onChange({ states: states.map((state, i) => (i === index ? { ...state, ...patch } : state)) })
  return (
    <div className="space-y-5">
      {states.map((state, index) => (
        <div key={index} className="are-state">
          <IconButton
            id={state.iconAssetId}
            name={nameOf(state, index)}
            semanticType="SPELL_ICON"
            round
            className="size-12"
            onChange={(iconAssetId) => change(index, { iconAssetId })}
          />
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Field
                  label={`Mã trạng thái ${index + 1}`}
                  value={state.key}
                  onChange={(key) =>
                    onChange({
                      states: states.map((other, i) => (i === index ? { ...other, key } : other)),
                      ...(content.defaultStateKey === state.key ? { defaultStateKey: key || null } : {}),
                    })
                  }
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Bỏ trạng thái ${index + 1}`}
                onClick={() =>
                  onChange({
                    states: states.filter((_, i) => i !== index),
                    ...(content.defaultStateKey === state.key ? { defaultStateKey: null } : {}),
                  })
                }
              >
                <Trash2 />
              </Button>
            </div>
            <ReferenceLanguage translations={state.translations} editing={language}>
              <WarehouseTranslations
                value={state.translations}
                locale={language}
                fixedLanguage
                onChange={(translations) => change(index, { translations })}
              />
            </ReferenceLanguage>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap items-end gap-3">
        {states.length > 0 && (
          <label className="grid min-w-48 gap-1.5 text-sm">
            <span>Trạng thái mặc định</span>
            <NativeSelect
              className="w-full"
              value={content.defaultStateKey ?? ""}
              onChange={(event) => onChange({ defaultStateKey: event.target.value || null })}
            >
              <option value="">Chưa chọn</option>
              {states
                .filter((state) => state.key)
                .map((state, index) => (
                  <option key={state.key} value={state.key}>
                    {nameOf(state, index)}
                  </option>
                ))}
            </NativeSelect>
          </label>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            onChange({
              states: [
                ...states,
                {
                  key: "",
                  iconAssetId: null,
                  translations: [{ locale: language, name: "", summary: null, description: null }],
                },
              ],
            })
          }
        >
          <Plus /> Thêm trạng thái
        </Button>
      </div>
    </div>
  )
}

export function SpellReferencesView({ content }: Pick<SpellPartProps, "content">) {
  const images = content.referenceImages ?? []
  return (
    <ul className="flex flex-wrap gap-4">
      {images.map(({ assetId, notes }) => (
        <li key={assetId} className="w-24 space-y-2">
          <HeroAsset id={assetId} alt={notes ?? "Ảnh tham khảo"} preview frameAspectRatio={1} className="w-full" />
          {notes && <p className="type-meta text-center">{notes}</p>}
        </li>
      ))}
    </ul>
  )
}

/** Old pictures of the spell, each with a word on where it was seen. */
export function SpellReferencesForm({ content, onChange }: SpellPartProps) {
  const images = content.referenceImages ?? []
  return (
    <div className="space-y-3">
      {images.map((image, index) => (
        <div key={index} className="flex items-end gap-3">
          <IconButton
            id={image.assetId || null}
            name={`tham khảo ${index + 1}`}
            semanticType="SPELL_ICON"
            className="size-16"
            onChange={(assetId) =>
              onChange({
                referenceImages: images.map((other, i) => (i === index ? { ...other, assetId: assetId ?? "" } : other)),
              })
            }
          />
          <div className="min-w-0 flex-1">
            <Field
              label="Ghi chú ảnh"
              value={image.notes ?? ""}
              onChange={(notes) =>
                onChange({
                  referenceImages: images.map((other, i) => (i === index ? { ...other, notes: notes || null } : other)),
                })
              }
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Bỏ ảnh tham khảo ${index + 1}`}
            onClick={() => onChange({ referenceImages: images.filter((_, i) => i !== index) })}
          >
            <Trash2 />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onChange({ referenceImages: [...images, { assetId: "", notes: null }] })}
      >
        <Plus /> Thêm ảnh
      </Button>
    </div>
  )
}
