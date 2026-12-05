import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { LoaderCircle, Upload, WandSparkles, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { plateInk } from "@aov/ui/lib/team-plate"
import { useSession } from "@/app/auth/auth-gate"
import { backendRequest } from "@/app/auth/session"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { slugify } from "@/lib/text"
import { tournamentApi } from "../api/tournament-api"
import { Segmented } from "@/components/segmented"
import {
  redrawLogo,
  redrawSources,
  redrawSvg,
  type LogoPixels,
  type Redraw,
  type RedrawSource,
} from "../model/logo-redraw"
import { RegistryLogoUploadError, uploadRegistryLogo } from "../model/team-logo-upload"
import { OwnerNameHints, OwnerNameInput } from "../../media/components/owner-name-field"

/** The long side of the uploaded picture; the plate shows it far smaller, so it stays sharp on any screen. */
const PNG_SIZE = 1024
const OPEN_WHITE = 0.72
/** The ground of the preview while the team has no colour yet, the same dark neutral the service suggests. */
const NO_COLOR = "#202330"
const SOURCE_LABELS = [
  ["light", "Logo nền sáng"],
  ["dark", "Logo nền tối"],
] as const

/**
 * The logo redrawn for plates (ADR-050): one colour, with its light inner parts such as letters left open, so a logo
 * like FPT's keeps its letters on the plate. It is drawn in the browser from the logo's own pixels, previewed on the
 * plates above while the editor tunes it, and uploaded to Media as a white picture only when the editor says so.
 */
export function PlateLogoRedraw({
  name,
  logoUrl,
  logoDarkUrl,
  color,
  value,
  onChange,
  onDraftChange,
  onBusyChange,
}: {
  name: string
  logoUrl: string
  logoDarkUrl: string
  /** The plate colour the preview stands on, empty while the team has none. */
  color: string
  value: string
  onChange: (url: string) => void
  /** The redraw being tuned, as a picture address, so the plates above can show it; null once it is gone. */
  onDraftChange: (url: string | null) => void
  onBusyChange: (busy: boolean) => void
}) {
  const canUpload = useSession().actor?.capabilities.includes("media:write") ?? false
  const [pixels, setPixels] = useState<{ source: RedrawSource; pixels: LogoPixels } | null>(null)
  const [smoothing, setSmoothing] = useState(0.9)
  const [open, setOpen] = useState(true)
  const [reading, setReading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  // Not inferred from the team name: the person uploading says who owns the image.
  const [owner, setOwner] = useState("")
  const ownerInput = useRef<HTMLInputElement>(null)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])

  const redraw = useMemo(
    () => (pixels ? redrawLogo(pixels.pixels, { white: open ? OPEN_WHITE : 1, smoothing }) : null),
    [pixels, open, smoothing],
  )
  const empty = !!redraw && !redraw.d
  const draft = useMemo(
    () => (redraw && !empty ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(redrawSvg(redraw))}` : null),
    [redraw, empty],
  )
  useEffect(() => onDraftChange(draft), [draft, onDraftChange])
  const ground = color || NO_COLOR
  const inked = useMemo(
    () =>
      redraw && !empty
        ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
            redrawSvg(redraw, redraw.width, plateInk(ground) === "white" ? "#fff" : "#121212"),
          )}`
        : null,
    [redraw, empty, ground],
  )
  const busy = reading || uploading
  useEffect(() => {
    onBusyChange(busy)
    return () => onBusyChange(false)
  }, [busy, onBusyChange])

  const sources = redrawSources(logoUrl, logoDarkUrl, plateInk(color || NO_COLOR))

  async function read(source = sources[0]) {
    if (!source || busy) return
    const run = new AbortController()
    controller.current?.abort()
    controller.current = run
    setReading(true)
    setError("")
    try {
      const read = await tournamentApi.logoPixels(source.url, run.signal)
      setPixels({ source, pixels: { ...read, data: Uint8Array.from(atob(read.data), (c) => c.charCodeAt(0)) } })
      setOpen(!source.dark)
    } catch (cause) {
      if (!run.signal.aborted) setError(`Không đọc được logo: ${errorMessage(cause)}`)
    } finally {
      if (!run.signal.aborted) setReading(false)
    }
  }

  async function upload() {
    if (!redraw || empty || !pixels || busy || !canUpload) return
    if (!owner.trim()) {
      setError("Điền chủ sở hữu ảnh trước khi tải lên.")
      ownerInput.current?.focus()
      return
    }
    const run = new AbortController()
    controller.current = run
    setUploading(true)
    setError("")
    try {
      const file = new File([await pngOf(redraw)], `${slugify(name) || "doi"}-khung.png`, { type: "image/png" })
      const url = await uploadRegistryLogo(
        backendRequest,
        file,
        { kind: "plate", name, sourceUrl: pixels.source.url, ownerName: owner },
        run.signal,
      )
      if (run.signal.aborted) return
      onChange(url)
      setPixels(null)
    } catch (cause) {
      if (!run.signal.aborted)
        setError(
          cause instanceof RegistryLogoUploadError
            ? "Ảnh chưa có đường dẫn hợp lệ. Hãy thử tải lại."
            : cause instanceof ApiError && cause.status === 403
              ? "Cần quyền media:write để tải ảnh lên kho."
              : errorMessage(cause),
        )
    } finally {
      if (!run.signal.aborted) setUploading(false)
    }
  }

  const hasLogo = sources.length > 0
  return (
    <div className="grid min-w-0 gap-2 border-t pt-3">
      <div className="flex items-center justify-between gap-2">
        <span className="type-label">Logo vẽ lại cho khung</span>
        {value && !redraw && (
          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => onChange("")}>
            <X aria-hidden />
            Bỏ
          </Button>
        )}
      </div>
      {!redraw && (
        <p className="type-meta">
          {value
            ? "Khung đang dùng logo vẽ lại, luôn tô bằng màu chữ của khung."
            : "Vẽ logo thành một màu, chữ và chi tiết sáng bên trong để trống, để khung giữ được nét của logo."}
        </p>
      )}
      {redraw && (
        <div className="flex flex-wrap items-center gap-3">
          <Tile label="Logo gốc" color={ground}>
            <img src={pixels!.source.url} alt="" />
          </Tile>
          <Tile label="Vẽ lại" color={ground}>
            {inked ? <img src={inked} alt="" data-plate-draft /> : <span className="type-meta">Trống</span>}
          </Tile>
          <div className="grid min-w-40 flex-1 gap-2">
            {sources.length > 1 && (
              <Segmented
                label="Vẽ từ"
                value={pixels!.source.dark ? "dark" : "light"}
                options={SOURCE_LABELS}
                onChange={(next) => void read(sources.find((source) => source.dark === (next === "dark")))}
              />
            )}
            <label className="grid gap-1">
              <span className="type-meta">Độ mượt nét: {smoothing.toFixed(1)}</span>
              <input
                type="range"
                min={0.3}
                max={1.6}
                step={0.1}
                value={smoothing}
                disabled={busy}
                onChange={(event) => setSmoothing(Number(event.target.value))}
              />
            </label>
            <label className="flex items-center gap-2 type-meta">
              <input
                type="checkbox"
                checked={open}
                disabled={busy}
                onChange={(event) => setOpen(event.target.checked)}
              />
              Để trống phần trắng (chữ, viền sáng)
            </label>
          </div>
        </div>
      )}
      {empty && <p className="type-meta">Logo không còn phần màu nào để vẽ. Thử bỏ chọn “Để trống phần trắng”.</p>}
      {redraw && canUpload && (
        <label className="grid gap-1.5 type-meta">
          Chủ sở hữu ảnh (bắt buộc khi tải lên)
          <OwnerNameInput
            ref={ownerInput}
            value={owner}
            disabled={busy}
            aria-invalid={(!!error && !owner.trim()) || undefined}
            placeholder="Ví dụ: tên đội, ban tổ chức, Garena…"
            onValueChange={(next) => {
              setOwner(next)
              if (next.trim()) setError("")
            }}
          />
          <OwnerNameHints value={owner} disabled={busy} onPick={setOwner} />
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasLogo || busy}
          onClick={() => void read(pixels?.source)}
        >
          {reading ? <LoaderCircle className="animate-spin" aria-hidden /> : <WandSparkles aria-hidden />}
          {reading ? "Đang đọc logo…" : redraw ? "Đọc lại logo" : "Vẽ lại từ logo"}
        </Button>
        {redraw && (
          <>
            <Button type="button" size="sm" disabled={!canUpload || empty || busy} onClick={() => void upload()}>
              {uploading ? <LoaderCircle className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
              {uploading ? "Đang tải lên…" : "Tải lên và dùng"}
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setPixels(null)}>
              Hủy
            </Button>
          </>
        )}
        {!hasLogo && <span className="type-meta">Cần logo trước.</span>}
        {redraw && !canUpload && <span className="type-meta">Cần quyền media:write để tải ảnh.</span>}
      </div>
      {error && (
        <p className="type-body text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

function Tile({ label, color, children }: { label: string; color: string; children: ReactNode }) {
  return (
    <figure className="grid justify-items-center gap-1">
      <span
        className="grid size-20 place-items-center rounded-md p-2 [&_img]:max-h-full [&_img]:max-w-full [&_img]:object-contain"
        style={{ background: color }}
      >
        {children}
      </span>
      <figcaption className="type-meta">{label}</figcaption>
    </figure>
  )
}

/** The redraw as a white PNG on a transparent ground, its long side {@link PNG_SIZE} pixels. */
async function pngOf(redraw: Redraw): Promise<Blob> {
  const scale = PNG_SIZE / Math.max(redraw.width, redraw.height)
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(redraw.width * scale))
  canvas.height = Math.max(1, Math.round(redraw.height * scale))
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Trình duyệt không vẽ được ảnh.")
  context.scale(scale, scale)
  context.fillStyle = "#fff"
  context.fill(new Path2D(redraw.d), "evenodd")
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Trình duyệt không vẽ được ảnh."))), "image/png"),
  )
}
