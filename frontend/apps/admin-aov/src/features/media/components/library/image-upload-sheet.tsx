import { useState } from "react"
import { NativeSelect } from "@/components/native-select"
import { ToolSheet } from "@/components/tool-sheet"
import { AssetUpload } from "@/features/publishing/components/assets/asset-upload"
import { imageTypeLabel } from "@/lib/image-types"
import { IMAGE_KINDS } from "../../model/image-library"
import { needsNoCredit } from "../../model/media-source-gaps"

/** A picture added to the library before anything uses it. */
export function ImageUploadSheet({ onClose, onAdded }: { onClose: () => void; onAdded: (assetId: string) => void }) {
  const [type, setType] = useState("HERO_HEAD")
  return (
    <ToolSheet title="Thêm ảnh" open onClose={onClose}>
      <label className="grid gap-1.5 pt-1">
        <span className="type-label">Loại ảnh</span>
        <NativeSelect value={type} onChange={(event) => setType(event.target.value)}>
          {/* Avatars are uploaded by their users from the profile, without an owner. */}
          {IMAGE_KINDS.filter(([kind]) => !needsNoCredit(kind)).map(([kind]) => (
            <option key={kind} value={kind}>
              {imageTypeLabel(kind)}
            </option>
          ))}
        </NativeSelect>
      </label>
      <AssetUpload key={type} semanticType={type} onBusyChange={() => {}} onUploaded={onAdded} />
    </ToolSheet>
  )
}
