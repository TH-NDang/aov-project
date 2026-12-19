import { useState, type FormEvent } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@aov/ui/components/dialog"
import { Input } from "@aov/ui/components/input"
import { Label } from "@aov/ui/components/label"
import type { LibraryChannelKind } from "@aov/ui/lib/video-library"
import { errorMessage } from "@/lib/api/errors"
import { channelVideoApi, channelVideoKeys } from "./channel-videos-api"
import { CHANNEL_KINDS, KIND_NAMES } from "./channel-videos-model"

/** A link of a YouTube channel, by its id, its handle or an old name; the server reads which. */
const CHANNEL_LINK = /^https?:\/\/(www\.|m\.)?youtube\.com\/(?!(watch|shorts|live|embed|playlist|results)\b)[^/?#\s]+/i

/** What each kind of channel brings to the Wiki, in a line under its name. */
const KIND_NOTES: Record<LibraryChannelKind, string> = {
  OFFICIAL: "Mọi video, lên Wiki ngay.",
  CREATOR: "Chỉ video mẹo về một, hai tướng, vào Nháp chờ duyệt.",
}

/** Starts reading another channel; its videos come in with the next reading. */
export function AddChannelDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-lg">{open && <AddChannelForm onClose={onClose} />}</DialogContent>
    </Dialog>
  )
}

function AddChannelForm({ onClose }: { onClose: () => void }) {
  const cache = useQueryClient()
  const [url, setUrl] = useState("")
  // Official channels are few and already read; what editors add now is mostly creators.
  const [kind, setKind] = useState<LibraryChannelKind>("CREATOR")
  const add = useMutation({
    mutationFn: () => channelVideoApi.addChannel(url.trim(), kind),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: channelVideoKeys.channels })
      onClose()
    },
    meta: { silent: true, successMessage: "Đã thêm kênh. Video về sau lần đọc tới." },
  })
  const valid = CHANNEL_LINK.test(url.trim())

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (valid) add.mutate()
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Thêm kênh</DialogTitle>
        <DialogDescription>Video của kênh về sau lần đọc tới.</DialogDescription>
      </DialogHeader>

      <fieldset className="grid gap-2">
        <legend className="type-label mb-1.5">Loại kênh</legend>
        {CHANNEL_KINDS.map((option) => (
          <label
            key={option}
            className="flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 has-checked:border-primary has-checked:bg-primary/5"
          >
            <input
              type="radio"
              name="cv-add-kind"
              className="mt-1"
              checked={kind === option}
              onChange={() => setKind(option)}
            />
            <span className="grid gap-0.5">
              <span className="type-label">{KIND_NAMES[option]}</span>
              <span className="type-meta">{KIND_NOTES[option]}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="grid gap-1.5">
        <Label htmlFor="cv-add-url">Liên kết kênh YouTube</Label>
        <Input
          id="cv-add-url"
          type="url"
          inputMode="url"
          required
          placeholder="https://www.youtube.com/@…"
          value={url}
          aria-invalid={!!url && !valid}
          onChange={(event) => setUrl(event.target.value)}
        />
      </div>

      {add.error && (
        <p role="alert" className="type-body text-destructive">
          {errorMessage(add.error)}
        </p>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Hủy
        </Button>
        <Button type="submit" disabled={!valid || add.isPending}>
          {add.isPending && <Loader2 className="size-4 animate-spin" />} Thêm kênh
        </Button>
      </DialogFooter>
    </form>
  )
}
