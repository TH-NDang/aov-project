import { useState } from "react"
import { ImagePlus } from "lucide-react"
import type { ProfileKind } from "@aov/community-contracts"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { CircuitMarkTile } from "@/components/circuit-mark-tile"
import { Segmented } from "@/components/segmented"
import { ThemedLogoImg } from "@/components/themed-logo-img"
import { ToolSheet } from "@/components/tool-sheet"
import { RegistryLogoField } from "@/features/tournaments/components/registry-logo"
import { ProfileImageField } from "../components/profile-image-field"
import type { ProfileDraft } from "./use-profile-draft"

type Picture = "logo" | "dark" | "cover"
const NAMES: Record<Picture, string> = { logo: "Logo", dark: "Logo nền tối", cover: "Ảnh bìa" }
const SUBJECTS = { TEAM: "team", ORGANIZATION: "organization", CIRCUIT: "circuit" } as const

/** The logo of a profile, which opens all its pictures. A person has none: the service keeps no picture of them. */
export function ProfilePictures({
  kind,
  code,
  draft: { content, fields, set, setFields },
  canEdit,
  onBusy,
}: {
  kind: Exclude<ProfileKind, "PLAYER" | "PERSON">
  code: string
  draft: ProfileDraft
  canEdit: boolean
  onBusy: (busy: boolean) => void
}) {
  const [open, setOpen] = useState<Picture | null>(null)
  const [uploading, setUploading] = useState(false)
  const busy = (now: boolean) => {
    setUploading(now)
    onBusy(now)
  }
  // Only a team plays under a record, which keeps the second logo.
  const pictures = (Object.keys(NAMES) as Picture[]).filter(
    (picture) => picture !== "dark" || (kind === "TEAM" && fields),
  )
  const mark = kind === "CIRCUIT" ? circuitMarkOf(code) : undefined
  const face = mark ? (
    <CircuitMarkTile mark={mark} className="size-full" />
  ) : (
    <ThemedLogoImg
      url={content.avatarUrl}
      darkUrl={fields?.logoDarkUrl}
      alt=""
      className="size-full object-contain"
      fallback={<ImagePlus aria-hidden className="size-6" />}
    />
  )
  return (
    <div className="pfe-pictures" data-spot="picture">
      {canEdit ? (
        <button
          type="button"
          className="pfe-logo"
          aria-label="Sửa logo và ảnh bìa"
          title="Sửa logo và ảnh bìa"
          onClick={() => setOpen("logo")}
        >
          {face}
        </button>
      ) : (
        <span className="pfe-logo">{face}</span>
      )}
      {open && (
        <ToolSheet title="Hình ảnh" open onClose={() => !uploading && setOpen(null)}>
          <div className="flex pt-4">
            <Segmented
              label="Ảnh nào"
              value={open}
              options={pictures.map((picture) => [picture, NAMES[picture]] as const)}
              onChange={(picture) => !uploading && setOpen(picture)}
            />
          </div>
          {open === "dark" ? (
            <RegistryLogoField
              kind="teams"
              dark
              name={content.name}
              usual={content.avatarUrl ?? undefined}
              value={fields?.logoDarkUrl ?? ""}
              onChange={(logoDarkUrl) => setFields({ logoDarkUrl: logoDarkUrl || null })}
              onBusyChange={busy}
            />
          ) : (
            <ProfileImageField
              key={open}
              label={NAMES[open]}
              shape={open}
              subject={open === "cover" ? "cover" : SUBJECTS[kind]}
              name={content.name}
              value={(open === "cover" ? content.coverUrl : content.avatarUrl) ?? ""}
              onChange={(url) => set(open === "cover" ? { coverUrl: url || null } : { avatarUrl: url || null })}
              onBusyChange={busy}
            />
          )}
        </ToolSheet>
      )}
    </div>
  )
}
