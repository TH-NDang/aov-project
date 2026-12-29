import { useId, type Ref } from "react"
import { Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { Textarea } from "@aov/ui/components/textarea"
import type { SkillStateIcon, SkillStateText } from "@/lib/hero-types"
import { HeroAsset } from "../editing/hero-asset"
import { SKILL_CONDITION_LIMIT, conditionValue } from "./skill-condition-field"

/** What the server accepts for what a skill does in a state. */
export const STATE_EFFECT_LIMIT = 2000

/** The state with one of its texts rewritten; a language left without any text is no longer listed. */
export function withStateText(
  icon: SkillStateIcon,
  locale: string,
  change: Partial<Omit<SkillStateText, "locale">>,
): SkillStateText[] {
  const texts = icon.translations ?? []
  const old = texts.find((text) => text.locale === locale)
  const next = { locale, condition: old?.condition ?? null, effect: old?.effect ?? null, ...change }
  const empty = !next.condition?.trim() && !next.effect?.trim()
  if (!old) return empty ? texts : [...texts, next]
  return texts.flatMap((text) => (text !== old ? [text] : empty ? [] : [next]))
}

/** One state of a skill: its picture and name, then why the skill turns into it and what it does then. */
export function SkillStateRow({
  icon,
  ownAssetId,
  locale,
  listId,
  nameRef,
  onChange,
  onRemove,
}: {
  icon: SkillStateIcon
  /** The skill's own picture, which the normal state keeps. */
  ownAssetId: string | null
  locale: string
  /** The list of names to offer. */
  listId: string
  nameRef: Ref<HTMLInputElement>
  onChange: (next: Partial<SkillStateIcon>) => void
  onRemove: () => void
}) {
  const id = useId()
  const written = icon.translations?.find((text) => text.locale === locale)
  // Another language's text shows in an empty field, so a translator sees what to say.
  const source = icon.translations?.find((text) => text.locale === "vi-VN")
  const name = icon.label || (icon.assetId ? "chưa đặt tên" : "thường")
  return (
    <li className="space-y-3 rounded-lg border p-3">
      <div className="flex items-center gap-3">
        <HeroAsset id={icon.assetId ?? ownAssetId} className="size-10 shrink-0 rounded-full" frameAspectRatio={1} />
        <label className="min-w-0 flex-1">
          <span className="sr-only">Tên trạng thái</span>
          <Input
            ref={nameRef}
            value={icon.label}
            maxLength={64}
            required
            list={listId}
            placeholder={icon.assetId ? "Ví dụ: Hải quái" : "Tên trạng thái thường, ví dụ: Trên đường"}
            onChange={(event) => onChange({ label: event.target.value })}
          />
        </label>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-8 shrink-0"
          aria-label={`Bỏ trạng thái ${name}`}
          title="Bỏ trạng thái này"
          onClick={onRemove}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
      <label className="grid gap-1.5">
        <span className="type-label">Khi nào đổi</span>
        <Input
          value={written?.condition ?? ""}
          maxLength={SKILL_CONDITION_LIMIT}
          placeholder={source?.condition ?? "Ví dụ: Nội tại đủ 5 cộng dồn"}
          onChange={(event) =>
            onChange({ translations: withStateText(icon, locale, { condition: conditionValue(event.target.value) }) })
          }
        />
      </label>
      <label className="grid gap-1.5">
        <span className="type-label">Lúc đó chiêu làm gì</span>
        <Textarea
          rows={3}
          value={written?.effect ?? ""}
          maxLength={STATE_EFFECT_LIMIT}
          aria-describedby={`${id}-effect`}
          placeholder={source?.effect ?? undefined}
          onChange={(event) =>
            onChange({ translations: withStateText(icon, locale, { effect: event.target.value || null }) })
          }
        />
        <span id={`${id}-effect`} className="type-meta">
          Mỗi ý một dòng. Chép nguyên câu trong mô tả thì Wiki chuyển câu đó xuống đây và số vẫn theo bản cập nhật.
        </span>
      </label>
    </li>
  )
}
