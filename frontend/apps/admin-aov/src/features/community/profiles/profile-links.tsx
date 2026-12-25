import { useState } from "react"
import { ExternalLink, Trash2 } from "lucide-react"
import type { ProfileLink } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { Input } from "@aov/ui/components/input"
import { OfficialBadge } from "@aov/ui/components/official-badge"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { PlatformIcon, platformOf } from "../components/platform-icon"
import { Field } from "../components/profile-form-primitives"

const isUrl = (text: string) => /^https?:\/\/\S+\.\S+$/i.test(text)

/** A pasted address says which channel it is, so its name writes itself and stays open to change. */
function linkOfUrl(url: string, name: string): ProfileLink {
  return { url, label: `${platformOf(url).name} ${name}`.trim(), official: false }
}

/** The channels of a profile: click one to change it, paste an address to add one. */
export function ProfileLinks({
  links,
  name,
  onChange,
}: {
  links: ProfileLink[]
  name: string
  /** None for someone who may only read. */
  onChange?: (links: ProfileLink[]) => void
}) {
  const [pasted, setPasted] = useState("")
  const add = (text: string) => {
    const url = text.trim()
    if (!onChange || !isUrl(url)) return false
    // The same address twice says nothing new.
    if (!links.some((link) => link.url === url)) onChange([...links, linkOfUrl(url, name)])
    setPasted("")
    return true
  }
  return (
    <div className="flex flex-wrap items-center gap-2" data-spot="links">
      {links.map((link, index) =>
        onChange ? (
          <LinkChip
            key={index}
            link={link}
            onChange={(next) => onChange(links.map((own, at) => (at === index ? next : own)))}
            onRemove={() => onChange(links.filter((_, at) => at !== index))}
          />
        ) : (
          <Button key={index} variant="outline" size="sm" className="max-w-full" asChild>
            <a href={link.url} target="_blank" rel="noreferrer">
              <LinkFace link={link} />
            </a>
          </Button>
        ),
      )}
      {onChange && (
        <Input
          aria-label="Dán liên kết kênh"
          placeholder="Dán liên kết"
          className="w-48 border-dashed"
          inputMode="url"
          maxLength={2048}
          value={pasted}
          onChange={(event) => setPasted(event.target.value)}
          onPaste={(event) => {
            if (!pasted && add(event.clipboardData.getData("text"))) event.preventDefault()
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.ctrlKey && !event.metaKey && add(pasted)) event.preventDefault()
          }}
          onBlur={() => add(pasted)}
          aria-invalid={
            (!!pasted.trim() && !isUrl(pasted.trim()) && !"https://".startsWith(pasted.trim().slice(0, 8))) || undefined
          }
        />
      )}
    </div>
  )
}

const LinkFace = ({ link }: { link: ProfileLink }) => (
  <>
    <PlatformIcon url={link.url} className="size-5" />
    <span className="truncate">{link.label || link.url}</span>
    {link.official && <OfficialBadge className="size-3.5" label="Kênh chính thức" />}
  </>
)

function LinkChip({
  link,
  onChange,
  onRemove,
}: {
  link: ProfileLink
  onChange: (link: ProfileLink) => void
  onRemove: () => void
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="max-w-full" title="Bấm để sửa">
          <LinkFace link={link} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={16} className="w-96 max-w-[calc(100vw-2rem)] space-y-4">
        <Field
          label="Tên kênh"
          maxLength={200}
          value={link.label}
          onChange={(event) => onChange({ ...link, label: event.target.value })}
        />
        <Field
          label="Đường dẫn"
          inputMode="url"
          maxLength={2048}
          value={link.url}
          onChange={(event) => onChange({ ...link, url: event.target.value })}
        />
        <label className="type-body flex w-fit items-center gap-2">
          <Checkbox
            checked={!!link.official}
            onCheckedChange={(checked) => onChange({ ...link, official: checked === true })}
          />
          Kênh chính thức
        </label>
        <div className="flex justify-between gap-2">
          <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={onRemove}>
            <Trash2 /> Gỡ
          </Button>
          {isUrl(link.url) && (
            <Button variant="outline" size="sm" asChild>
              <a href={link.url} target="_blank" rel="noreferrer">
                <ExternalLink /> Mở kênh
              </a>
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
