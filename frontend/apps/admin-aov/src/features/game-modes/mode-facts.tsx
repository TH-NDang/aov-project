import { LocalTime } from "@aov/ui/components/local-time"
import { modeDurationText } from "@aov/ui/lib/game-mode"
import { dayKeyInZone, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { FactSelect, FactText } from "@/components/fact-fields"
import type { AvailabilityStatus, ModeContent, ModeGroup } from "./game-mode-api"
import { AVAILABILITY_LABEL } from "./game-mode-import"

const GROUPS: readonly (readonly [ModeGroup, string])[] = [
  ["PVP", "PVP"],
  ["ENTERTAINMENT", "Giải trí"],
]

/** Reads a length as it is typed, such as `20-30` or `15`; nothing written means it is not known. */
export function readDuration(text: string): ModeContent["duration"] {
  const numbers = (text.match(/\d+/g) ?? []).slice(0, 2).map(Number)
  return numbers.length ? { minMinutes: Math.min(...numbers), maxMinutes: Math.max(...numbers) } : null
}

/** What a mode is in a few words, each changed by clicking it. When it is open is kept for Admin only. */
export function ModeFacts({
  content,
  onChange,
}: {
  content: ModeContent
  onChange?: (patch: Partial<ModeContent>) => void
}) {
  const text = (key: "name" | "playersLabel") =>
    onChange && ((value: string) => onChange({ [key]: key === "name" ? value : value || null }))
  return (
    <dl className="fct-list">
      <FactText label="Tên" spot="name" maxLength={120} value={content.name} onChange={text("name")} />
      <FactSelect
        label="Nhóm"
        spot="group"
        value={content.group ?? ""}
        options={GROUPS}
        empty="Chưa chọn"
        onChange={onChange && ((group) => onChange({ group: (group || null) as ModeGroup | null }))}
      />
      <FactText
        label="Số người"
        maxLength={40}
        placeholder="5v5, 8 người"
        value={content.playersLabel ?? ""}
        onChange={text("playersLabel")}
      />
      <FactText
        label="Thời lượng"
        placeholder="Số phút, như 20-30"
        value={(modeDurationText(content.duration) ?? "").replace(" phút", "")}
        onChange={onChange && ((typed) => onChange({ duration: readDuration(typed) }))}
      >
        {modeDurationText(content.duration)}
      </FactText>
      <Availability value={content.availability} onChange={onChange} />
    </dl>
  )
}

type Availability = NonNullable<ModeContent["availability"]>

/** When the mode is open. The dates and the words of the game are asked for only where they say something. */
function Availability({
  value,
  onChange,
}: {
  value: ModeContent["availability"]
  onChange?: (patch: Partial<ModeContent>) => void
}) {
  const timeZone = useUserTimeZone()
  const now: Availability = value ?? { status: null }
  // Whatever is changed was seen in the game today.
  const set = (patch: Partial<Availability>) =>
    onChange?.({ availability: { ...now, observedOn: dayKeyInZone(new Date(), timeZone), ...patch } })
  const limited = now.status === "LIMITED" || now.status === "SPECIAL"
  const line = (key: "startsOn" | "endsOn" | "gameLabel" | "note", label: string, type?: "date", maxLength?: number) =>
    (limited || now[key]) && (
      <FactText
        label={label}
        type={type}
        maxLength={maxLength}
        value={now[key] ?? ""}
        onChange={onChange && ((typed) => set({ [key]: typed || null }))}
      >
        {type && <LocalTime value={now[key]} />}
      </FactText>
    )
  return (
    <>
      <FactSelect
        label="Mở khi nào"
        spot="availability"
        value={now.status ?? ""}
        options={Object.entries(AVAILABILITY_LABEL)}
        empty={now.status ? null : "Chưa chọn"}
        onChange={onChange && ((status) => set({ status: (status || null) as AvailabilityStatus | null }))}
      >
        <span className="type-meta" title="Wiki không hiện chế độ đang mở hay đóng">
          {now.observedOn ? (
            <>
              Xem ngày <LocalTime value={now.observedOn} />
            </>
          ) : (
            "Chỉ trong Admin"
          )}
        </span>
      </FactSelect>
      {line("startsOn", "Từ ngày", "date")}
      {line("endsOn", "Đến ngày", "date")}
      {line("gameLabel", "Chữ trong game", undefined, 120)}
      {line("note", "Ghi chú", undefined, 500)}
    </>
  )
}
