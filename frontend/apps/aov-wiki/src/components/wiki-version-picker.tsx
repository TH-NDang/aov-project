import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { cn } from "@aov/ui/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import { useWikiContext, type WikiPatch, useWikiText } from "../context/wiki-context"
import { testBuildPatch } from "../lib/test-build"
import { testServerQuery } from "../lib/updates-api"
import { useMediaQuery } from "../lib/use-media-query"
import { PatchName } from "./hero-patch-name"
import { PatchAgo, PatchChangesTitle } from "./patch-changes-row"
import { WikiIcon } from "./wiki-icon"
import "./wiki-version-picker.css"
import { WikiTip } from "./wiki-tip"

/** How long a mouse rests on the version before its menu opens, and how long it may wander off before it closes. */
const HOVER_OPEN_MS = 120
const HOVER_CLOSE_MS = 220

/**
 * Says which game version the page shows. The whole line, label included, opens a menu of the versions that changed
 * what the page lists (`changedVariants` names them) with the version shown and the whole season, so a press on any
 * of its words always opens it, even where no other version changed the page. Patches still on the test server
 * (ADR-052) lead the menu, so a reader can open the test build from any page that reads it. With a mouse the menu
 * opens as soon as the pointer rests on the line and closes once it has left both the line and the menu; touch and the
 * keyboard open it with a press.
 */
export function WikiVersionPicker({
  changedVariants,
  className,
  appearance = "line",
  optionDetail,
  testBuilds = true,
}: {
  changedVariants?: ReadonlySet<string>
  /** Places the picker in the row that holds it. */
  className?: string
  /**
   * `pill` draws it as a frosted pill, for a picker at the end of a page's title or over artwork such as the head of
   * the Build page. `title` makes the version the title of what follows, its day large with how long ago it was under
   * it, for the first line of a phone's page.
   */
  appearance?: "line" | "pill" | "title"
  /** More to say about a version in the menu, beside its day, such as what it did to the page's subject. */
  optionDetail?: (patch: WikiPatch) => ReactNode
  /** Offers the patches on the test server; off where the page cannot be read at them. */
  testBuilds?: boolean
}) {
  const {
    options,
    optionsPending,
    seasonId,
    patchVariantId,
    setScope,
    shownPatch: selectedPatch,
    region,
    locale,
  } = useWikiContext()
  const testServer = useQuery({ ...testServerQuery({ region, locale }), enabled: testBuilds })
  const root = useRef<HTMLDivElement>(null)
  const [align, setAlign] = useState<"start" | "end">("start")
  const [open, setOpen] = useState(false)
  const hoverable = useMediaQuery("(hover: hover) and (pointer: fine)")
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const show = (next: boolean) => {
    // The menu opens toward the middle of the page, whichever side the control stands on.
    const box = next && root.current?.getBoundingClientRect()
    if (box) setAlign(box.left + box.width / 2 > window.innerWidth / 2 ? "end" : "start")
    setOpen(next)
  }
  const byMouse = (event: PointerEvent) => hoverable && event.pointerType === "mouse"
  const later = (next: boolean, delay: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => show(next), delay)
  }
  const hover = {
    onPointerEnter: (event: PointerEvent) => {
      if (byMouse(event)) later(true, open ? 0 : HOVER_OPEN_MS)
    },
    onPointerLeave: (event: PointerEvent) => {
      if (byMouse(event)) later(false, HOVER_CLOSE_MS)
    },
  }
  const text = useWikiText()
  const titled = appearance === "title"
  const historical = !!(seasonId || patchVariantId)
  const activePatch = patchVariantId || (!seasonId && options?.currentPatchVariantId) || ""
  const activeSeason = selectedPatch?.seasonId || seasonId || options?.currentSeasonId
  // An address can name a version this market does not have; the season in force would then be the wrong name.
  const unknown = !!patchVariantId && !selectedPatch
  const seasonLabel = unknown ? undefined : options?.seasons.find((season) => season.id === activeSeason)?.displayName
  const onTest = !!selectedPatch?.onTest
  // The test builds the menu offers: those on the server now, and the one the address names even if it has left.
  const rulesetId = options?.currentRulesetId ?? ""
  const offeredTests = (testBuilds ? (testServer.data ?? []) : []).map((release) => testBuildPatch(release, rulesetId))
  const testPatches =
    onTest && selectedPatch && !offeredTests.some((patch) => patch.id === selectedPatch.id)
      ? [selectedPatch, ...offeredTests]
      : offeredTests
  // A whole season is named as a season. The narrowest phones keep only the noun, so the value is never cut short.
  const label = (
    <span className="wiki-version-label">
      <span>{text("Dữ liệu ", "Data from ")}</span>
      {onTest
        ? text("bản", "the")
        : selectedPatch || unknown || optionsPending
          ? text("bản", "version")
          : text("mùa", "season")}
    </span>
  )

  if (optionsPending)
    return (
      <div className={cn("wiki-version-picker", className)} data-appearance={appearance} aria-busy="true">
        {label}
        <span className="wiki-version-loading" aria-hidden="true" />
      </div>
    )
  if (!seasonLabel && !selectedPatch && !unknown) return null

  const patches = options?.patches.filter((patch) => changedVariants?.has(patch.id) || patch.id === activePatch) ?? []
  const seasons = (options?.seasons ?? [])
    .filter((season) => season.id === activeSeason || patches.some((patch) => patch.seasonId === season.id))
    .sort((a, b) => b.ordinal - a.ordinal)
  const current = text("Đang áp dụng", "Current")
  const chosen = (
    <span className="wiki-version-option-check">
      <WikiIcon name="check" size={18} />
      <span className="sr-only">{text("Đang xem", "Showing")}</span>
    </span>
  )
  const value = (
    <>
      {onTest && <WikiIcon className="wiki-version-flask" name="flask" size={16} />}
      <span className="wiki-version-value">
        {selectedPatch ? <PatchName patch={selectedPatch} /> : (seasonLabel ?? text("không còn", "not found"))}
      </span>
      {/* A pill keeps only the live dot; the word stays for screen readers and on hover. */}
      {selectedPatch?.isCurrent && (
        <WikiTip cut title={current}>
          <span className="wiki-version-live">
            <span className="wiki-version-live-word" data-cut="">
              {current}
            </span>
          </span>
        </WikiTip>
      )}
    </>
  )

  const title = (
    <>
      <span className="wiki-version-title">
        {onTest && <WikiIcon className="wiki-version-flask" name="flask" size={16} />}
        <span className="wiki-version-value">
          <PatchChangesTitle short />
        </span>
        {seasons.length > 0 && <WikiIcon name="chevron" size={18} />}
      </span>
      <span className="wiki-version-since" data-live={selectedPatch?.isCurrent || undefined}>
        {selectedPatch?.isCurrent && <span className="sr-only">{current}, </span>}
        {onTest
          ? text("Chưa ra mắt", "Not released yet")
          : unknown
            ? text("Không còn", "Not found")
            : !patchVariantId && seasonId
              ? text("Cả mùa", "The whole season")
              : selectedPatch && <PatchAgo patch={selectedPatch} />}
      </span>
    </>
  )

  return (
    <div
      ref={root}
      className={cn("wiki-version-picker", className)}
      data-appearance={appearance}
      role="group"
      aria-label={text("Phiên bản dữ liệu", "Data version")}
      data-historical={historical || undefined}
    >
      {seasons.length || titled ? null : label}
      {seasons.length ? (
        <DropdownMenu
          modal={false}
          open={open}
          onOpenChange={(next) => {
            window.clearTimeout(timer.current)
            show(next)
          }}
        >
          <DropdownMenuTrigger
            className="wiki-version-trigger"
            {...hover}
            onPointerDown={(event) => {
              // A menu the mouse has already opened stays open when the value is then clicked.
              if (open && byMouse(event)) event.preventDefault()
            }}
          >
            {titled ? (
              title
            ) : (
              <>
                {label}
                {value}
                <WikiIcon name="chevron" size={16} />
              </>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align={align}
            sideOffset={6}
            className="wiki-version-menu"
            {...hover}
            drawerTitle={text("Xem dữ liệu theo phiên bản", "Read the data of a version")}
          >
            {testPatches.length > 0 && (
              <div className="wiki-version-season" role="group" aria-label={text("Máy chủ thử nghiệm", "Test server")}>
                <div className="wiki-version-season-name wiki-version-test-name" aria-hidden="true">
                  <WikiIcon className="wiki-version-flask" name="flask" size={16} />
                  {text("Máy chủ thử nghiệm", "Test server")}
                </div>
                {testPatches.map((patch) => (
                  <DropdownMenuItem
                    key={patch.id}
                    className="wiki-version-option wiki-version-option-patch"
                    data-chosen={patch.id === activePatch ? "" : undefined}
                    onSelect={() => setScope({ seasonId: "", patchVariantId: patch.id, includeUnscoped: false })}
                  >
                    <span className="wiki-version-option-name">
                      {patch.title || patch.code}
                      {optionDetail?.(patch)}
                    </span>
                    {patch.id === activePatch && chosen}
                    <span className="wiki-version-option-title">
                      {text("Chưa ra mắt, số liệu có thể đổi", "Not released yet; numbers may change")}
                    </span>
                  </DropdownMenuItem>
                ))}
              </div>
            )}
            {seasons.map((season) => (
              <div key={season.id} className="wiki-version-season" role="group" aria-label={season.displayName}>
                <div className="wiki-version-season-name" aria-hidden="true">
                  {season.displayName}
                </div>
                {patches
                  .filter((patch) => patch.seasonId === season.id)
                  .sort((a, b) => b.ordinal - a.ordinal)
                  .map((patch) => (
                    <DropdownMenuItem
                      key={patch.id}
                      className="wiki-version-option wiki-version-option-patch"
                      data-chosen={patch.id === activePatch ? "" : undefined}
                      onSelect={() =>
                        setScope(
                          patch.isCurrent
                            ? { seasonId: "", patchVariantId: "", includeUnscoped: false }
                            : { seasonId: season.id, patchVariantId: patch.id, includeUnscoped: false },
                        )
                      }
                    >
                      <span className="wiki-version-option-name">
                        <PatchName patch={patch} />
                        {patch.isCurrent ? (
                          <span className="wiki-version-live">{current}</span>
                        ) : (
                          <span className="wiki-version-ago">
                            <PatchAgo patch={patch} />
                          </span>
                        )}
                        {optionDetail?.(patch)}
                      </span>
                      {patch.id === activePatch && chosen}
                      {/* A version without a day is already named by its title. */}
                      {patch.regionalDate && patch.title && (
                        <span className="wiki-version-option-title">{patch.title}</span>
                      )}
                      {!changedVariants?.has(patch.id) && (
                        <span className="wiki-version-option-title">
                          {text("Không có thay đổi ở trang này", "No changes on this page")}
                        </span>
                      )}
                    </DropdownMenuItem>
                  ))}
                <DropdownMenuItem
                  className="wiki-version-option"
                  data-chosen={seasonId === season.id && !patchVariantId ? "" : undefined}
                  onSelect={() => setScope({ seasonId: season.id, patchVariantId: "", includeUnscoped: false })}
                >
                  <span className="wiki-version-option-name">
                    {text(`Cả mùa ${season.displayName}`, `All of ${season.displayName}`)}
                  </span>
                  {seasonId === season.id && !patchVariantId && chosen}
                </DropdownMenuItem>
              </div>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span className="wiki-version-static">{titled ? title : value}</span>
      )}
      {historical && (
        <button
          type="button"
          className="wiki-version-reset"
          aria-label={text("Về bản hiện tại", "Back to current")}
          onClick={() => setScope({ seasonId: "", patchVariantId: "", includeUnscoped: false })}
        >
          <WikiIcon name="reset" size={14} />
          <span className="wiki-version-reset-text">
            <span>{text("Về bản ", "Back to ")}</span>
            {text("hiện tại", "current")}
          </span>
        </button>
      )}
    </div>
  )
}
