import { UserRound, X } from "lucide-react"
import { useSearchParams } from "react-router"
import { Button } from "@aov/ui/components/button"
import {
  isLibraryCategory,
  LIBRARY_CATEGORIES,
  libraryCategoryName,
  type LibraryForm,
  type LibraryStatus,
} from "@aov/ui/lib/video-library"
import { FilterChoices, FilterPopover } from "@/components/filter-popover"
import { NativeSelect } from "@/components/native-select"
import { useSearchPatch } from "@/hooks/use-search-param"
import type { ChannelVideoFilter } from "./channel-videos-api"
import { FORM_NAMES, STATUS_NAMES } from "./channel-videos-model"
import { HeroFace, HeroPicker } from "./hero-picker"
import { useLibraryChannels } from "./use-channel-videos"
import type { LibraryHeroes } from "./use-library-heroes"

const FORMS: LibraryForm[] = ["VIDEO", "SHORT", "LIVE"]
const STATUSES: LibraryStatus[] = ["PUBLISHED", "HIDDEN", "DRAFT"]
const KEYS = ["status", "form", "category", "hero", "channel"] as const

const oneOf = <T extends string>(options: readonly T[], value: string | null) =>
  options.find((option) => option === value)

/** The filter an address names. Readers see the published videos, so those are the ones listed unless it says so. */
export function readChannelVideoFilter(params: URLSearchParams): ChannelVideoFilter & { status: LibraryStatus } {
  const category = params.get("category")
  const untagged = params.get("untagged") === "1"
  return {
    status: oneOf(STATUSES, params.get("status")) ?? "PUBLISHED",
    form: oneOf(FORMS, params.get("form")),
    category: isLibraryCategory(category) ? category : undefined,
    heroId: (!untagged && params.get("hero")) || undefined,
    untagged,
    channel: params.get("channel") || undefined,
    q: params.get("q") || undefined,
  }
}

/** Narrows the channels' videos; a video that still needs a hero cannot be looked for by one. */
export function ChannelVideoFilters({ heroes }: { heroes: LibraryHeroes }) {
  const [params] = useSearchParams()
  const update = useSearchPatch()
  const channels = useLibraryChannels().data ?? []
  const filter = readChannelVideoFilter(params)
  const hero = filter.heroId ? heroes.byId.get(filter.heroId) : undefined
  const count = [filter.status !== "PUBLISHED", filter.form, filter.category, filter.heroId, filter.channel]
  return (
    <div className="ml-auto">
      <FilterPopover
        align="end"
        count={count.filter(Boolean).length}
        onClear={() => update(Object.fromEntries(KEYS.map((key) => [key, ""])))}
      >
        <FilterChoices
          label="Trạng thái"
          options={STATUSES.map((status) => [status, STATUS_NAMES[status]] as const)}
          value={filter.status}
          onChange={(status) => update({ status: status === "PUBLISHED" ? "" : status })}
        />
        <FilterChoices
          label="Dạng"
          options={FORMS.map((form) => [form, FORM_NAMES[form]] as const)}
          value={filter.form ?? ""}
          onChange={(form) => update({ form })}
        />
        <label className="grid gap-2">
          <span className="type-label">Loại</span>
          <NativeSelect value={filter.category ?? ""} onChange={(event) => update({ category: event.target.value })}>
            <option value="">Mọi loại</option>
            {LIBRARY_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {libraryCategoryName(category, "vi-VN")}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="grid gap-2">
          <span className="type-label">Kênh</span>
          <NativeSelect value={filter.channel ?? ""} onChange={(event) => update({ channel: event.target.value })}>
            <option value="">Mọi kênh</option>
            {channels.map((channel) => (
              <option key={channel.id} value={channel.channelId}>
                {channel.title}
              </option>
            ))}
          </NativeSelect>
        </label>
        {!filter.untagged && (
          <fieldset>
            <legend className="type-label mb-2">Tướng</legend>
            {filter.heroId ? (
              <Button type="button" size="sm" variant="secondary" onClick={() => update({ hero: "" })}>
                <HeroFace hero={hero} /> {hero?.name ?? "Tướng đã chọn"} <X aria-label="Bỏ lọc tướng" />
              </Button>
            ) : (
              <HeroPicker heroes={heroes.pickable} selected={[]} single onToggle={({ id }) => update({ hero: id })}>
                <Button type="button" size="sm" variant="outline">
                  <UserRound aria-hidden /> Chọn tướng
                </Button>
              </HeroPicker>
            )}
          </fieldset>
        )}
      </FilterPopover>
    </div>
  )
}
