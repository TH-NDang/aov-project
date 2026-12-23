import { type ReactNode } from "react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@aov/ui/components/select"
import { HeroAsset } from "@/features/publishing/components/editing/hero-asset"
import { Field } from "../../../publishing/components/editing/fields"
import { warehouseText } from "@aov/ui/lib/warehouse-content"
import type { SecondaryKind, SecondaryContent, SecondaryBranch } from "../../model/secondary-content"
import { NativeSelect } from "@/components/native-select"
import { ENCHANTMENT_ACTIVATIONS, enchantmentActivationName } from "@aov/ui/lib/enchantment-use"

/** Seconds of the match, shown and typed in minutes, since the game counts these moments in minutes. */
const minutesOf = (seconds: number | null | undefined) => (seconds == null ? "" : seconds / 60)
const secondsOf = (minutes: string) => (minutes === "" ? null : Math.round(Number(minutes) * 60))
const numberOrNull = (value: string) => (value === "" ? null : Number(value))
const vietnamese = (vi: string) => vi

/** What sets an enchantment, an arcana or a spell apart: where it stands, and how it is used in a match. */
export function SecondaryDetailsForm({
  kind,
  content,
  onChange,
  branches,
  locale,
  order,
}: {
  kind: SecondaryKind
  content: SecondaryContent
  onChange: (value: Partial<SecondaryContent>) => void
  branches: SecondaryBranch[]
  locale: string
  /** Sets the order inside the tier of an enchantment. */
  order?: ReactNode
}) {
  if (kind === "enchantments")
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5 sm:col-span-2">
          <span className="type-label">Hệ phù hiệu</span>
          <Select value={content.branchCode || ""} onValueChange={(branchCode) => onChange({ branchCode })}>
            <SelectTrigger className="w-full" aria-label="Hệ phù hiệu">
              <SelectValue placeholder="Chọn hệ" />
            </SelectTrigger>
            <SelectContent>
              {content.branchCode && !branches.some((branch) => branch.code === content.branchCode) && (
                <SelectItem value={content.branchCode}>{content.branchCode}</SelectItem>
              )}
              {branches.map((branch) => (
                <SelectItem key={branch.code} value={branch.code}>
                  <span className="flex items-center gap-2">
                    <HeroAsset id={branch.iconAssetId} frameAspectRatio={1} className="size-5 rounded-full" />
                    {warehouseText(branch.translations, locale)?.name || branch.code}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <TierField value={content.tier ?? 1} onChange={(tier) => onChange({ tier })} />
        <div className="self-end">{order}</div>
        <EnchantmentUseFields content={content} onChange={onChange} />
      </div>
    )
  if (kind === "arcana")
    return (
      <div className="grid grid-cols-2 gap-4">
        <label className="grid gap-1.5 text-sm">
          <span>Màu ngọc</span>
          <NativeSelect
            className="w-full"
            value={content.color ?? "RED"}
            onChange={(event) => onChange({ color: event.target.value as SecondaryContent["color"] })}
          >
            <option value="RED">Đỏ</option>
            <option value="PURPLE">Tím</option>
            <option value="GREEN">Xanh</option>
          </NativeSelect>
        </label>
        <TierField value={content.tier ?? 3} onChange={(tier) => onChange({ tier })} />
      </div>
    )
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Hồi chiêu (giây)"
          type="number"
          min={0}
          value={content.cooldownSeconds ?? ""}
          onChange={(value) => onChange({ cooldownSeconds: value === "" ? null : Number(value) })}
        />
        <label className="grid gap-1.5 text-sm">
          <span>Khả dụng</span>
          <NativeSelect
            className="w-full"
            value={content.availability ?? "UNKNOWN"}
            onChange={(event) => onChange({ availability: event.target.value as SecondaryContent["availability"] })}
          >
            <option value="AVAILABLE">Đang có</option>
            <option value="REMOVED">Đã gỡ</option>
            <option value="UNKNOWN">Chưa xác định</option>
          </NativeSelect>
        </label>
        <Field
          label="Thứ tự hiển thị"
          type="number"
          min={0}
          step={1}
          value={content.displayOrder ?? 0}
          onChange={(value) => onChange({ displayOrder: Number(value) })}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field
          label="Số lần tích trữ"
          type="number"
          min={1}
          step={1}
          value={content.maxCharges ?? ""}
          onChange={(value) => onChange({ maxCharges: value === "" ? null : Number(value) })}
        />
        <Field
          label="Thời gian tích (giây)"
          type="number"
          min={0}
          value={content.chargeRechargeSeconds ?? ""}
          onChange={(value) => onChange({ chargeRechargeSeconds: value === "" ? null : Number(value) })}
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={content.legacy ?? false}
          onChange={(event) => onChange({ legacy: event.target.checked })}
        />{" "}
        Phụ trợ cũ
      </label>
    </div>
  )
}

function TierField({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span>Cấp</span>
      <NativeSelect className="w-full" value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {[1, 2, 3].map((tier) => (
          <option key={tier} value={tier}>
            {["I", "II", "III"][tier - 1]}
          </option>
        ))}
      </NativeSelect>
    </label>
  )
}

/**
 * How an enchantment is used: passive, an active item the player triggers, or an upgrade of the talent; then its
 * cooldown (a range when it grows with each use), uses per match and the minutes of the match it can be used in. Empty
 * means unknown or no limit.
 */
function EnchantmentUseFields({
  content,
  onChange,
}: {
  content: SecondaryContent
  onChange: (value: Partial<SecondaryContent>) => void
}) {
  return (
    <fieldset className="grid gap-4 border-t pt-4 sm:col-span-2 sm:grid-cols-2">
      <legend className="type-label float-left mb-1 w-full">Cách dùng trong trận</legend>
      <label className="grid gap-1.5 text-sm sm:col-span-2">
        <span>Cách dùng</span>
        <NativeSelect
          className="w-full"
          value={content.activation ?? "UNKNOWN"}
          onChange={(event) => onChange({ activation: event.target.value as SecondaryContent["activation"] })}
        >
          {ENCHANTMENT_ACTIVATIONS.map((activation) => (
            <option key={activation} value={activation}>
              {enchantmentActivationName(activation, vietnamese)}
            </option>
          ))}
        </NativeSelect>
      </label>
      <Field
        label="Hồi chiêu (giây)"
        type="number"
        min={0}
        step="any"
        value={content.cooldownSeconds ?? ""}
        onChange={(value) => onChange({ cooldownSeconds: numberOrNull(value) })}
      />
      <Field
        label="Hồi chiêu dài nhất (giây)"
        title="Khi hồi chiêu tăng dần qua mỗi lần dùng, như Chuyển sinh: 100 đến 310 giây."
        type="number"
        min={0}
        step="any"
        value={content.cooldownMaxSeconds ?? ""}
        onChange={(value) => onChange({ cooldownMaxSeconds: numberOrNull(value) })}
      />
      <Field
        label="Số lần dùng mỗi trận"
        placeholder="Không giới hạn"
        type="number"
        min={1}
        step={1}
        value={content.maxUses ?? ""}
        onChange={(value) => onChange({ maxUses: numberOrNull(value) })}
      />
      <div className="hidden sm:block" />
      <Field
        label="Có từ phút"
        placeholder="Từ đầu trận"
        type="number"
        min={0}
        step="any"
        value={minutesOf(content.availableFromSeconds)}
        onChange={(value) => onChange({ availableFromSeconds: secondsOf(value) })}
      />
      <Field
        label="Dùng được đến phút"
        placeholder="Đến hết trận"
        type="number"
        min={0}
        step="any"
        value={minutesOf(content.availableUntilSeconds)}
        onChange={(value) => onChange({ availableUntilSeconds: secondsOf(value) })}
      />
    </fieldset>
  )
}
