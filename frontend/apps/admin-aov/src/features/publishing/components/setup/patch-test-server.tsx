import { useState, type FormEvent } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ExternalLink, FlaskConical } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { publicSiteUrl } from "@aov/ui/lib/public-site-url"
import { wikiPageUrl } from "@aov/ui/lib/wiki-routes"
import { useSession } from "@/app/auth/auth-gate"
import { backendRequest } from "@/app/auth/session"
import { errorMessage } from "@/lib/api/errors"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import type { PublicationOverview, Variant } from "../../api/publication-overview"

const publishing = createPublishingApi(backendRequest)
const WIKI_URL = publicSiteUrl(import.meta.env?.VITE_WIKI_URL, 5173, window.location.origin)
const TEST_SERVER_PAGE = wikiPageUrl(WIKI_URL, "/updates/test-server", "vi-VN")

/** dd/mm/yyyy of a yyyy-mm-dd day. */
export const testServerDay = (day: string) => day.split("-").reverse().join("/")

/** Every market that plans the patch already plays it, so the Wiki no longer shows it as a test server build. */
const shipped = (variant: Variant, data: PublicationOverview) => {
  const releases = data.releases.filter((release) => release.variantId === variant.id && release.status !== "CANCELLED")
  return releases.length > 0 && releases.every((release) => release.phase === "CURRENT" || release.phase === "PAST")
}

/** The patch has a test server day and some market still waits for it. */
export const onTestServer = (variant: Variant, data: PublicationOverview) =>
  !!variant.testOpenedOn && !shipped(variant, data)

/** Today in the editor's own clock, as the date field writes it. */
const today = () => {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-")
}

/**
 * The day the game's test server opened this patch (ADR-052). From that day until a market reaches the patch, the
 * Wiki shows it on its test server page with the changes recorded so far and its videos.
 */
export function PatchTestServer({ variant, data }: { variant: Variant; data: PublicationOverview }) {
  const cache = useQueryClient()
  const canPublish = useSession().actor?.capabilities.includes("patch:publish") ?? false
  const opened = variant.testOpenedOn ?? ""
  const [day, setDay] = useState(opened || today())
  const mutation = useMutation({
    mutationFn: (openedOn: string | null) => publishing.savePatchTestServer(variant.id, openedOn),
    onSuccess: async (_, openedOn) => {
      toast.success(openedOn ? `Thử nghiệm từ ${testServerDay(openedOn)}` : "Đã bỏ khỏi trang thử nghiệm")
      await cache.invalidateQueries({ queryKey: publishingKeys.overview })
    },
    meta: { silent: true },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (day && day !== opened) mutation.mutate(day)
  }
  return (
    <div className="space-y-4 text-sm">
      <div
        className={
          onTestServer(variant, data)
            ? "space-y-1 rounded-lg border border-dashed border-(--aov-warning) bg-(--aov-warning)/10 p-3"
            : "space-y-1 rounded-lg bg-muted/30 p-3"
        }
      >
        <p className="flex flex-wrap items-center gap-2 font-medium">
          <FlaskConical aria-hidden className="size-4" />
          {opened ? `Đang thử nghiệm từ ${testServerDay(opened)}` : "Chưa lên máy chủ thử nghiệm"}
          {opened && (
            <a
              href={TEST_SERVER_PAGE}
              target="_blank"
              rel="noreferrer"
              className="ml-auto inline-flex items-center gap-1 font-normal text-primary underline-offset-4 hover:underline"
            >
              Xem trên Wiki
              <ExternalLink aria-hidden className="size-3.5" />
            </a>
          )}
        </p>
        <p className="type-meta">
          {shipped(variant, data)
            ? "Bản đã ra mắt nên Wiki không còn hiện ở trang thử nghiệm."
            : opened
              ? "Wiki hiện thay đổi đã ghi và video của bản này tới ngày bản ra mắt."
              : "Chọn ngày mở để Wiki hiện thay đổi đã ghi và video của bản này tới ngày ra mắt."}
        </p>
      </div>
      {canPublish ? (
        <form className="flex flex-wrap items-end gap-2" onSubmit={submit} noValidate>
          <label className="grid gap-1">
            <span className="type-label">Ngày mở máy chủ thử nghiệm</span>
            <Input type="date" required value={day} onChange={(event) => setDay(event.target.value)} className="w-44" />
          </label>
          <Button type="submit" disabled={mutation.isPending || !day || day === opened}>
            {opened ? "Đổi ngày" : "Lưu"}
          </Button>
          {opened && (
            <Button
              type="button"
              variant="ghost"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(null)}
              className="text-destructive"
            >
              Bỏ khỏi trang thử nghiệm
            </Button>
          )}
        </form>
      ) : (
        <p className="type-meta">Cần quyền xuất bản patch để đổi ngày.</p>
      )}
      {mutation.error && (
        <p role="alert" className="text-destructive">
          {errorMessage(mutation.error)}
        </p>
      )}
    </div>
  )
}
