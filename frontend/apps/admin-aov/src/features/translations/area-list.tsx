import { Check } from "lucide-react"
import { GameIcon } from "@aov/ui/components/game-icons"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { NativeSelect } from "@/components/native-select"
import { formatNumber } from "@/lib/text"
import { TRANSLATION_AREAS, type TranslationArea } from "./translation-model"

/** The parts of the catalogs with how many entries each still lacks: a column, or one field on a phone. */
export function AreaList({
  counts,
  area,
  onPick,
}: {
  counts: ReadonlyMap<TranslationArea, number>
  area: TranslationArea
  onPick: (area: TranslationArea) => void
}) {
  if (usePageLayout() === "compact")
    return (
      <NativeSelect
        aria-label="Phần cần dịch"
        className="w-full"
        value={area}
        onChange={(event) => onPick(event.target.value as TranslationArea)}
      >
        {TRANSLATION_AREAS.map(({ key, label }) => (
          <option key={key} value={key}>
            {label}, {counts.has(key) ? formatNumber(counts.get(key)!) : "đủ"}
          </option>
        ))}
      </NativeSelect>
    )
  return (
    <nav className="trn-areas" aria-label="Phần cần dịch">
      {TRANSLATION_AREAS.map(({ key, label, icon }) => (
        <button
          key={key}
          type="button"
          className="trn-area"
          aria-current={key === area || undefined}
          onClick={() => onPick(key)}
        >
          <GameIcon name={icon} size={20} />
          <span className="type-label">{label}</span>
          <span className="trn-count">
            {counts.has(key) ? (
              formatNumber(counts.get(key)!)
            ) : (
              <>
                <Check className="size-4" aria-hidden /> <span className="sr-only">đủ</span>
              </>
            )}
          </span>
        </button>
      ))}
    </nav>
  )
}
