import { useMutation, useQueryClient, type UseQueryResult } from "@tanstack/react-query"
import { CalendarDays, Clock3, Coins, Languages, Palette } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { chooseCurrency, useUserCurrency } from "@aov/ui/lib/currency"
import {
  DATE_FORMATS,
  canonicalTimeZone,
  chooseDateFormat,
  chooseTimeZone,
  dateFormatLabel,
  isDateFormat,
  useDateFormat,
  useUserTimeZone,
  type DateFormat,
} from "@aov/ui/lib/time-zone"
import { cn } from "@aov/ui/lib/utils"
import { useTheme } from "@/app/theme"
import { THEME_CHOICES } from "@/app/layout/user-menu"
import { ProfilePreferencePicker, currencyOptions, languageOptions, timeZoneOptions } from "./profile-preference-picker"
import { profileError, saveProfile, selfProfile, userKeys, type UserProfile } from "./user-api"

const dateFormatOptions = DATE_FORMATS.map((value) => ({ value, label: dateFormatLabel(value) }))

type Preferences = Pick<UserProfile, "locale" | "timeZone" | "currency"> & { dateFormat?: DateFormat }

/** Where the account page's settings card starts; old links to the settings page land on it. */
export const SETTINGS_ANCHOR = "cai-dat"

/**
 * How the app reads for this person, beside their profile on the account page. Each choice is kept the moment it is
 * picked, unlike the profile above it, which waits for its save button.
 */
export function AccountSettings({ profile, className }: { profile: UseQueryResult<UserProfile>; className?: string }) {
  const client = useQueryClient()
  const timeZone = useUserTimeZone()
  const dateFormat = useDateFormat()
  const currency = useUserCurrency()
  const { theme, setTheme } = useTheme()
  const save = useMutation({
    mutationFn: async (change: Partial<Preferences>) => {
      // The other apps share this profile, so the copy on this page may be out of date.
      const latest = await selfProfile()
      return saveProfile(latest.id, {
        displayName: latest.displayName,
        biography: latest.biography,
        locale: latest.locale,
        timeZone: latest.timeZone,
        avatarAssetId: latest.avatarAssetId,
        dateFormat: latest.dateFormat,
        currency: latest.currency,
        ...change,
        expectedVersion: latest.version,
      })
    },
    meta: { successMessage: "Đã lưu cài đặt." },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: userKeys.all })
    },
  })
  const disabled = !profile.data || save.isPending
  return (
    <section
      id={SETTINGS_ANCHOR}
      aria-labelledby="account-settings-title"
      className={cn("scroll-mt-4 overflow-hidden admin-panel shadow-sm", className)}
    >
      <div className="flex items-baseline justify-between gap-3 border-b px-4 py-3">
        <h2 id="account-settings-title" className="type-section-title">
          Cài đặt
        </h2>
        <span className="type-meta">Tự lưu khi chọn</span>
      </div>
      {profile.isError ? (
        <div role="alert" className="space-y-2 p-4">
          <p className="type-body">{profileError(profile.error)}</p>
          <Button variant="outline" onClick={() => void profile.refetch()}>
            Thử lại
          </Button>
        </div>
      ) : (
        <div className="divide-y">
          <ProfilePreferencePicker
            label="Ngôn ngữ"
            icon={Languages}
            value={profile.data?.locale ?? ""}
            options={languageOptions}
            disabled={disabled}
            onChange={(value) => save.mutate({ locale: value })}
          />
          <ProfilePreferencePicker
            label="Múi giờ"
            showTime
            icon={Clock3}
            value={canonicalTimeZone(timeZone)}
            options={timeZoneOptions}
            disabled={disabled}
            onChange={(value) => {
              void chooseTimeZone(value)
              save.mutate({ timeZone: value })
            }}
          />
          <ProfilePreferencePicker
            label="Định dạng ngày"
            icon={CalendarDays}
            value={dateFormat}
            options={dateFormatOptions}
            disabled={disabled}
            onChange={(value) => {
              if (!isDateFormat(value)) return
              void chooseDateFormat(value)
              save.mutate({ dateFormat: value })
            }}
          />
          <ProfilePreferencePicker
            label="Tiền tệ"
            icon={Coins}
            value={currency}
            options={currencyOptions}
            disabled={disabled}
            onChange={(value) => {
              void chooseCurrency(value)
              save.mutate({ currency: value })
            }}
          />
        </div>
      )}
      {/* The theme belongs to this browser, not the profile, so it stays usable while the profile cannot load. */}
      <div className="space-y-2.5 border-t px-4 py-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-(--aov-accent-soft) text-(--aov-accent) ring-1 ring-(--aov-accent)/25 ring-inset"
          >
            <Palette className="size-4.5" />
          </span>
          <span id="account-theme" className="type-meta">
            Giao diện
          </span>
        </div>
        <div
          role="radiogroup"
          aria-labelledby="account-theme"
          className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1"
        >
          {THEME_CHOICES.map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={theme === value}
              onClick={() => setTheme(value)}
              className="flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-checked:bg-background aria-checked:text-foreground aria-checked:shadow-sm"
            >
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              {value === "system" ? "Tự động" : label}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
