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
import { errorMessage } from "@/lib/api/errors"
import { channelVideoApi, channelVideoKeys } from "./channel-videos-api"

/** A link of a YouTube channel, by its id, its handle or an old name; the server reads which. */
const CHANNEL_LINK = /^https?:\/\/(www\.|m\.)?youtube\.com\/(?!(watch|shorts|live|embed|playlist|results)\b)[^/?#\s]+/i

/** Starts reading another official channel; its videos come in with the next reading. */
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
  const add = useMutation({
    mutationFn: () => channelVideoApi.addChannel(url.trim()),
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
        <DialogTitle>Thêm kênh chính thức</DialogTitle>
        <DialogDescription>Video mới của kênh sẽ lên Wiki như hai kênh đang đọc.</DialogDescription>
      </DialogHeader>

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
