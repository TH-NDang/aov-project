import { useState, type ReactNode } from "react"
import { AlertTriangle, ChevronRight, CircleAlert, CircleCheck, Info, RefreshCw } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import { LocalMoney } from "@aov/ui/components/local-money"
import { LocalTime } from "@aov/ui/components/local-time"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { useSession } from "@/app/auth/auth-gate"
import { EntryPage } from "@/components/entry-page"
import { ErrorState, LoadingState } from "@/components/query-state"
import {
  useSizedCopyProgress,
  useStorageSummary,
  type CapacityLevel,
  type StorageSummary,
} from "@/features/files/files-api"
import {
  formatCount,
  formatMonth,
  formatShare,
  formatStorage,
  LEVEL_COLORS,
  LEVEL_LABELS,
} from "@/features/files/files-format"
import { OrphansSheet } from "@/features/files/orphans-sheet"
import { Meter } from "./meter"
import { holdings, mainHoldings, monthCost, uploadMonths, worstLevel } from "./storage-figures"
import "./storage-entry.css"

/** How much of the R2 free tier is used, what takes the room and what can go (ADR-030 section 9). */
export function StorageEntry({ onBack }: { onBack: () => void }) {
  const summary = useStorageSummary()
  return (
    <EntryPage
      name="Dung lượng"
      onBack={onBack}
      actions={
        <Button
          variant="ghost"
          size="icon"
          aria-label="Đọc lại số liệu"
          title="Đọc lại số liệu"
          disabled={summary.isFetching}
          onClick={() => void summary.refetch()}
        >
          <RefreshCw aria-hidden className={summary.isFetching ? "motion-safe:animate-spin" : undefined} />
        </Button>
      }
    >
      {summary.isLoadingError ? (
        <ErrorState message="Không đọc được số liệu dung lượng." onRetry={() => void summary.refetch()} />
      ) : !summary.data ? (
        <LoadingState />
      ) : (
        <StorageReport summary={summary.data} />
      )}
    </EntryPage>
  )
}

function StorageReport({ summary }: { summary: StorageSummary }) {
  const { storage, operations, freeTier } = summary
  const counted = operations.source === "ESTIMATE" ? " (ước lượng)" : ""
  const months = uploadMonths(summary)
  const most = Math.max(1, ...months.map(({ bytes }) => bytes))
  return (
    <>
      <section aria-label="So với mức miễn phí" className="grid gap-5">
        <Verdict summary={summary} />
        <div className="sto-limits">
          <Limit
            name="Đã lưu"
            used={formatStorage(storage.bytes)}
            free={formatStorage(freeTier.storageBytes)}
            share={storage.share}
            level={storage.level}
          />
          <Limit
            name={`Lượt ghi tháng này${counted}`}
            used={formatCount(operations.classA)}
            free={formatCount(freeTier.classAOperations)}
            share={operations.classAShare}
            level={operations.classALevel}
          />
          <Limit
            name={`Lượt đọc tháng này${counted}`}
            used={formatCount(operations.classB)}
            free={formatCount(freeTier.classBOperations)}
            share={operations.classBShare}
            level={operations.classBLevel}
          />
        </div>
      </section>
      <Leftovers summary={summary} />
      <Holdings summary={summary} />
      <section aria-label="Tải lên theo tháng" className="grid gap-2">
        <h2 className="type-section-title">Tải lên theo tháng</h2>
        <ul>
          {months.map(({ month, bytes, files }) => (
            <li key={month} className="sto-row">
              <BarFacts name={formatMonth(month)} share={bytes / most} bytes={bytes} files={files} />
            </li>
          ))}
        </ul>
      </section>
      <CloudflareNote summary={summary} />
    </>
  )
}

const LEVEL_ICONS = { OK: CircleCheck, WARNING: CircleAlert, CRITICAL: AlertTriangle, OVER: AlertTriangle }

/** Whether anything has to be done, and what the month costs. */
function Verdict({ summary }: { summary: StorageSummary }) {
  const level = worstLevel(summary)
  const Icon = LEVEL_ICONS[level]
  const { prices } = summary
  const usd = (amount: number) => <LocalMoney amounts={[{ amount, currency: "USD" }]} />
  return (
    <div className="sto-verdict type-body">
      <Icon aria-hidden className="size-5" style={{ color: LEVEL_COLORS[level].ink }} />
      <strong className="type-section-title">{LEVEL_LABELS[level]}</strong>
      <span className="text-muted-foreground">Tháng này {usd(monthCost(summary))}</span>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Cách tính tiền" title="Cách tính tiền">
            <Info />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="grid gap-1.5 type-body">
          <p>Chỉ phần vượt mức miễn phí mới tính tiền:</p>
          <p>Lưu trữ {usd(prices.storageUsdPerGigabyteMonth)} mỗi GB một tháng</p>
          <p>Ghi {usd(prices.classAUsdPerMillion)} mỗi triệu lượt</p>
          <p>Đọc {usd(prices.classBUsdPerMillion)} mỗi triệu lượt</p>
          <p className="type-meta">Người xem tải ảnh qua CDN không tính phí.</p>
        </PopoverContent>
      </Popover>
    </div>
  )
}

function Limit(props: { name: string; used: string; free: string; share: number; level: CapacityLevel }) {
  return (
    <div className="grid content-start gap-1.5">
      <p className="type-meta">{props.name}</p>
      <p className="sto-used type-body">
        <strong>{props.used}</strong> / {props.free}
      </p>
      <Meter share={props.share} level={props.level} label={props.name} />
      <p className="type-meta">{formatShare(props.share)}</p>
    </div>
  )
}

/** What can go, or is still being made; nothing when the stores are tidy. */
function Leftovers({ summary }: { summary: StorageSummary }) {
  const [tidying, setTidying] = useState(false)
  const writable = !!useSession().actor?.capabilities.includes("media:write")
  const copies = useSizedCopyProgress().data
  const { orphanFiles, orphanBytes } = summary.buckets.find(({ role }) => role === "SOURCES") ?? {}
  const notes = [
    !!copies?.waiting &&
      `${formatCount(copies.waiting)} ảnh đang chờ tạo bản thu nhỏ${copies.enabled ? "" : " (đang tắt)"}`,
    !!copies?.failed && `${formatCount(copies.failed)} ảnh không tạo được bản thu nhỏ`,
  ].filter((note) => note !== false)
  return (
    <>
      {(!!orphanFiles || !!notes.length) && (
        <section aria-label="Việc dọn dẹp" className="grid gap-2">
          {!!orphanFiles && (
            <div className="sto-orphans">
              <p className="type-body min-w-0 flex-1">
                {formatCount(orphanFiles)} tệp không còn chỗ nào dùng, {formatStorage(orphanBytes ?? 0)}
              </p>
              <Button variant="outline" onClick={() => setTidying(true)}>
                Xem và dọn
              </Button>
            </div>
          )}
          {notes.map((note) => (
            <p key={note} className="type-meta">
              {note}
            </p>
          ))}
        </section>
      )}
      <OrphansSheet open={tidying} writable={writable} onClose={() => setTidying(false)} />
    </>
  )
}

function Holdings({ summary }: { summary: StorageSummary }) {
  const [all, setAll] = useState(false)
  const kinds = holdings(summary)
  const main = mainHoldings(kinds)
  const most = kinds[0]?.bytes || 1
  if (!kinds.length) return null
  return (
    <section aria-label="Đang chiếm chỗ" className="grid gap-2">
      <h2 className="type-section-title">Đang chiếm chỗ</h2>
      <ul>
        {kinds.slice(0, all ? undefined : main).map(({ key, name, bytes, files, to }) => {
          const facts = <BarFacts name={name} share={bytes / most} bytes={bytes} files={files} />
          return (
            <li key={key}>
              {to ? (
                <Link to={to} className="sto-row">
                  {facts}
                  <ChevronRight aria-hidden className="sto-go size-4" />
                </Link>
              ) : (
                <div className="sto-row">{facts}</div>
              )}
            </li>
          )
        })}
      </ul>
      {main < kinds.length && (
        <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setAll(!all)}>
          {all ? "Thu gọn" : `Xem thêm ${formatCount(kinds.length - main)} loại nhỏ`}
        </Button>
      )}
    </section>
  )
}

function BarFacts({ name, share, bytes, files }: { name: ReactNode; share: number; bytes: number; files: number }) {
  return (
    <>
      <span className="sto-name type-body">{name}</span>
      <span aria-hidden className="sto-bar">
        <span style={{ width: `${share * 100}%` }} />
      </span>
      <span className="sto-size type-body">{formatStorage(bytes)}</span>
      <span className="sto-files type-meta">{formatCount(files)} tệp</span>
    </>
  )
}

/** Where the figures come from, and how to have the real ones when they are only this site's own count. */
function CloudflareNote({ summary: { cloudflare } }: { summary: StorageSummary }) {
  if (cloudflare.state === "OK")
    return (
      <p className="type-meta">
        Số của Cloudflare
        {cloudflare.checkedAt && (
          <>
            , lúc <LocalTime value={cloudflare.checkedAt} />
          </>
        )}
      </p>
    )
  if (cloudflare.state === "UNAVAILABLE")
    return <p className="type-meta">Cloudflare chưa trả lời, đây là số đếm từ dữ liệu của trang.</p>
  return (
    <details className="type-body">
      <summary className="type-meta">Đây là số đếm từ dữ liệu của trang. Bật số thật của Cloudflare</summary>
      <ol className="mt-2 grid list-decimal gap-1 pl-5">
        <li>Trong Cloudflare, tạo API token chỉ có quyền Account Analytics: Read.</li>
        <li>
          Thêm <code>CLOUDFLARE_ACCOUNT_ID</code> và <code>CLOUDFLARE_ANALYTICS_TOKEN</code> vào tệp{" "}
          <code>.env.r2</code> của máy chủ, rồi khởi động lại máy chủ.
        </li>
      </ol>
    </details>
  )
}
