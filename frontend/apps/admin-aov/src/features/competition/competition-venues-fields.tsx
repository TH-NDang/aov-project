import { useState } from "react"
import { CalendarDays, MapPin, Pencil, Plus, Trash2 } from "lucide-react"
import type { CompetitionPlan } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { NativeSelect } from "@/components/native-select"
import { regionName } from "@/features/esports/model/labels"
import { CompetitionChoiceField } from "./competition-choice-field"
import { CompetitionEditSheet } from "./competition-edit-sheet"
import { cityOptions, textOptions, venueStageOptions } from "./competition-field-options"

const VENUE_COUNTRIES = ["VN", "TH", "TW", "HK", "ID", "MY", "PH", "SG", "KR", "CN", "JP"]
const MAX_VENUES = 30
const shortDay = (day?: string | null) => (day ? day.split("-").reverse().slice(0, 2).join("/") : "")

type Venue = CompetitionPlan["venues"][number]

/** Where the tournament is played, stage by stage. */
export function CompetitionVenuesFields({
  plan,
  savedPlan,
  disabled,
  onChange,
}: {
  plan: CompetitionPlan
  savedPlan: CompetitionPlan
  disabled: boolean
  onChange: (venues: Venue[]) => void
}) {
  const [editingVenue, setEditingVenue] = useState<number | null>(null)
  return (
    <div className="space-y-4">
      {plan.venues.length > 0 && (
        <div className="divide-y">
          {plan.venues.map((venue, index) => (
            <div key={index} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              <span className="type-label flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="type-body break-words">{venue.name || "Chưa đặt tên địa điểm"}</p>
                <p className="type-meta mt-1">
                  <MetaFacts
                    facts={[
                      {
                        key: "place",
                        icon: <MapPin aria-hidden />,
                        value: [venue.city || "Chưa chọn thành phố", venue.country && regionName(venue.country)]
                          .filter(Boolean)
                          .join(", "),
                      },
                      (venue.startsOn || venue.endsOn) && {
                        key: "days",
                        icon: <CalendarDays aria-hidden />,
                        value: [shortDay(venue.startsOn), shortDay(venue.endsOn)].filter(Boolean).join("–"),
                      },
                    ]}
                  />
                </p>
                <span className="type-meta mt-2 inline-flex rounded-md bg-muted px-2 py-1">
                  {plan.stages.find((stage) => stage.code === venue.stageCode)?.name ||
                    venue.stageCode ||
                    "Chưa gắn giai đoạn"}
                </span>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={disabled}
                aria-label={`Sửa địa điểm ${venue.name || index + 1}`}
                title="Sửa địa điểm"
                onClick={() => setEditingVenue(index)}
              >
                <Pencil size={16} />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={disabled}
                aria-label={`Bỏ địa điểm ${venue.name || index + 1}`}
                title="Bỏ địa điểm"
                onClick={() => onChange(plan.venues.filter((_, i) => i !== index))}
              >
                <Trash2 size={16} />
              </Button>
            </div>
          ))}
        </div>
      )}
      <Button
        type="button"
        variant="outline"
        disabled={disabled || plan.venues.length >= MAX_VENUES}
        onClick={() => setEditingVenue(plan.venues.length)}
      >
        <Plus aria-hidden /> Thêm địa điểm
      </Button>
      {editingVenue !== null && (
        <VenueDrawer
          initial={plan.venues[editingVenue]}
          knownVenues={[...savedPlan.venues, ...plan.venues]}
          stages={plan.stages}
          disabled={disabled}
          onClose={() => setEditingVenue(null)}
          onApply={(venue) => {
            onChange(
              editingVenue < plan.venues.length
                ? plan.venues.map((row, index) => (index === editingVenue ? venue : row))
                : [...plan.venues, venue],
            )
            setEditingVenue(null)
          }}
        />
      )}
    </div>
  )
}

function VenueDrawer({
  initial,
  knownVenues,
  stages,
  disabled,
  onApply,
  onClose,
}: {
  initial?: Venue
  knownVenues: Venue[]
  stages: CompetitionPlan["stages"]
  disabled: boolean
  onApply: (venue: Venue) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<Venue>(initial || { name: "", city: "", stageCode: "" })
  const cities = textOptions([...knownVenues.map((venue) => venue.city), ...cityOptions.map((option) => option.value)])
  return (
    <CompetitionEditSheet
      title={initial ? "Chỉnh sửa địa điểm" : "Thêm địa điểm"}
      disabled={disabled}
      onClose={onClose}
      onApply={() => onApply(draft)}
    >
      <CompetitionChoiceField
        label="Địa điểm"
        icon={MapPin}
        value={draft.name}
        options={textOptions(knownVenues.map((venue) => venue.name))}
        allowCustom
        clearable
        disabled={disabled}
        placeholder="Chọn hoặc thêm địa điểm"
        onChange={(name) => {
          const known = knownVenues.find((venue) => venue.name === name && venue.city)
          setDraft((current) => ({ ...current, name, ...(!current.city && known ? { city: known.city } : {}) }))
        }}
      />
      <CompetitionChoiceField
        label="Thành phố"
        value={draft.city}
        options={cities}
        allowCustom
        clearable
        maxLength={200}
        disabled={disabled}
        placeholder="Chọn hoặc thêm thành phố"
        onChange={(city) => setDraft((current) => ({ ...current, city }))}
      />
      <label className="grid min-w-0 gap-2">
        <span className="type-label">Giai đoạn</span>
        <NativeSelect
          className="w-full"
          disabled={disabled}
          value={draft.stageCode}
          onChange={(event) => setDraft((current) => ({ ...current, stageCode: event.target.value }))}
        >
          <option value="">Chưa gắn giai đoạn</option>
          {venueStageOptions(stages, draft.stageCode).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      </label>
      {!stages.length && <p className="type-meta">Thêm giai đoạn ở phần Thể thức rồi chọn tại đây.</p>}
      <label className="grid min-w-0 gap-2">
        <span className="type-label">Quốc gia</span>
        <NativeSelect
          className="w-full"
          disabled={disabled}
          value={draft.country ?? ""}
          onChange={(event) => setDraft((current) => ({ ...current, country: event.target.value || null }))}
        >
          <option value="">Chưa chọn</option>
          {VENUE_COUNTRIES.map((code) => (
            <option key={code} value={code}>
              {regionName(code)}
            </option>
          ))}
        </NativeSelect>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid min-w-0 gap-2">
          <span className="type-label">Từ ngày</span>
          <Input
            type="date"
            disabled={disabled}
            value={draft.startsOn ?? ""}
            onChange={(event) => setDraft((current) => ({ ...current, startsOn: event.target.value || null }))}
          />
        </label>
        <label className="grid min-w-0 gap-2">
          <span className="type-label">Đến ngày</span>
          <Input
            type="date"
            disabled={disabled}
            value={draft.endsOn ?? ""}
            onChange={(event) => setDraft((current) => ({ ...current, endsOn: event.target.value || null }))}
          />
        </label>
      </div>
      <p className="type-meta">Ghi ngày khi một giai đoạn diễn ra ở nhiều nơi, như chung kết sang nước khác.</p>
    </CompetitionEditSheet>
  )
}
