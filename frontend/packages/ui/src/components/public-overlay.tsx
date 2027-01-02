import {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
} from "react"
import { Slot } from "radix-ui"
import { Drawer as DrawerPrimitive } from "vaul"
import { cn } from "@aov/ui/lib/utils"
import { usePageLayout } from "../hooks/use-page-layout"
import { holdSheetEntry } from "../lib/sheet-history"
import * as DialogBase from "./dialog"
import * as PopoverBase from "./popover"
import * as MenuBase from "./dropdown-menu"
import { DrawerContent, DrawerHandle, DrawerTitle, DrawerClose, DrawerTrigger } from "./drawer"
import { useLocaleText } from "@aov/ui/hooks/use-locale-text"
import {
  NoSheetPage,
  SheetPageClose,
  SheetPageContent,
  SheetPageRootProvider,
  SheetPageTrigger,
  SheetPages,
  useSheetHost,
  useSheetPage,
} from "./sheet-pages"

/** These overlays sit under every app, so the close button takes the app's language instead of a prop. */
const useCloseLabel = () => useLocaleText()("Đóng", "Close")

const DrawerDepth = createContext(false)
const OverlayContext = createContext({ mobile: false, close: () => {} })

/**
 * Closes what is open when the reader goes back or forward. On a phone an open overlay holds an entry of the history of
 * its own (`entry`, lib/sheet-history.ts), so Back closes it before it leaves the page, and closing it takes the entry
 * back out. Without one, a step through the history closes it, since the page under it is then another one. It asks
 * once the page stands for the new address: the router draws that in a transition, and this one is drawn with it. An
 * overlay the address opens has closed by itself then, and closing it again would take the reader one more step back.
 */
function useClosedByHistory(open: boolean, close: () => void, entry: boolean) {
  const [steps, setSteps] = useState(0)
  const handled = useRef(0)
  const holds = open && entry
  useEffect(() => {
    const step = () => startTransition(() => setSteps((count) => count + 1))
    if (holds) return holdSheetEntry(step)
    if (!open) return
    window.addEventListener("popstate", step)
    return () => window.removeEventListener("popstate", step)
  }, [open, holds])
  useLayoutEffect(() => {
    if (steps === handled.current) return
    handled.current = steps
    if (open) close()
  })
}

/**
 * Whether an overlay holds an entry of the history of its own while it is open on a phone, so Back closes it. Off for
 * one that keeps an entry of its own through the router, as the Wiki's skin viewer does.
 */
type HistoryEntryProp = { historyEntry?: boolean }

/**
 * The phone's bottom sheet. It closes by a tap on the dimmed page above it, by Escape, or by dragging it down from
 * anywhere once its content is scrolled to the top, and when the reader goes back. A sheet opened from inside another
 * one never stacks over it: it becomes a page of that sheet, with a way back ("sheet-pages"), and shares the entry of
 * the history the sheet holds.
 */
export function PublicDrawer({
  historyEntry = true,
  ...props
}: ComponentProps<typeof DrawerPrimitive.Root> & HistoryEntryProp) {
  const nested = useContext(DrawerDepth)
  const hosted = useSheetHost()
  const compact = usePageLayout() === "compact"
  useClosedByHistory(
    props.open === true,
    () => props.onOpenChange?.(false),
    compact && historyEntry && !(nested && hosted),
  )
  // The library lets presses through to the page beside a drawer that is not modal only when its own trigger opened it.
  const through = props.open === true && props.modal === false
  useEffect(() => {
    if (!through) return
    const frame = requestAnimationFrame(() => {
      document.body.style.pointerEvents = "auto"
    })
    return () => cancelAnimationFrame(frame)
  }, [through])
  if (nested && hosted)
    return (
      <SheetPageRootProvider open={props.open} defaultOpen={props.defaultOpen} onOpenChange={props.onOpenChange}>
        {props.children}
      </SheetPageRootProvider>
    )
  const Root = nested ? DrawerPrimitive.NestedRoot : DrawerPrimitive.Root
  return (
    <DrawerDepth.Provider value={true}>
      <NoSheetPage>
        <Root direction="bottom" shouldScaleBackground={false} autoFocus {...props} />
      </NoSheetPage>
    </DrawerDepth.Provider>
  )
}

/** No visible close button: the sheet closes by a tap above it or a drag down; this one is for screen readers. */
function HiddenClose() {
  return <DrawerClose className="sr-only">{useCloseLabel()}</DrawerClose>
}

export function PublicDrawerContent({
  children,
  className,
  title,
  pageTitle = title,
  ...props
}: ComponentProps<typeof DrawerContent> & { title?: string; pageTitle?: string }) {
  const page = useSheetPage()
  if (page)
    return (
      <SheetPageContent {...props} className={className} title={pageTitle}>
        {children}
      </SheetPageContent>
    )
  return (
    <DrawerContent
      {...props}
      className={cn(className, "public-bottom-drawer")}
      overlayClassName="public-bottom-overlay"
      handle={<DrawerHandle className="public-bottom-handle" preventCycle />}
    >
      <SheetPages>
        {title && (
          <div className="public-bottom-heading">
            <DrawerTitle>{title}</DrawerTitle>
          </div>
        )}
        <HiddenClose />
        <div className="public-bottom-body">{children}</div>
      </SheetPages>
    </DrawerContent>
  )
}

type RootProps = ComponentProps<typeof DialogBase.Dialog> & { mobileDrawer?: boolean } & HistoryEntryProp

function OverlayRoot({
  kind,
  mobileDrawer = true,
  historyEntry = true,
  open: controlled,
  defaultOpen = false,
  onOpenChange,
  ...props
}: RootProps & { kind: "dialog" | "popover" | "menu" }) {
  const isMobile = usePageLayout() === "compact"
  const mobile = mobileDrawer && isMobile
  const [localOpen, setLocalOpen] = useState(defaultOpen)
  const open = controlled ?? localOpen
  const change = (next: boolean) => {
    setLocalOpen(next)
    onOpenChange?.(next)
  }
  // On a phone the drawer below closes itself. A dialog or a menu that stays one on a phone holds an entry there too.
  useClosedByHistory(open && !mobile, () => change(false), isMobile && historyEntry)
  const Root = mobile
    ? PublicDrawer
    : kind === "dialog"
      ? DialogBase.Dialog
      : kind === "menu"
        ? MenuBase.DropdownMenu
        : PopoverBase.Popover
  return (
    <OverlayContext.Provider value={{ mobile, close: () => change(false) }}>
      <Root {...props} open={open} onOpenChange={change} {...(mobile ? { modal: true, historyEntry } : {})} />
    </OverlayContext.Provider>
  )
}

export function Dialog(props: RootProps) {
  return <OverlayRoot kind="dialog" {...props} />
}

export function Popover(props: RootProps) {
  return <OverlayRoot kind="popover" {...props} />
}

export function DropdownMenu(props: RootProps) {
  return <OverlayRoot kind="menu" {...props} />
}

/** What opens the overlay: on a phone the sheet's trigger, or a row that opens a page inside the sheet around it. */
function useMobileTrigger() {
  const { mobile } = useContext(OverlayContext)
  const page = useSheetPage()
  return !mobile ? null : page ? SheetPageTrigger : DrawerTrigger
}

export function DialogTrigger(props: ComponentProps<typeof DialogBase.DialogTrigger>) {
  const Trigger = useMobileTrigger() ?? DialogBase.DialogTrigger
  return <Trigger {...props} />
}

export function PopoverTrigger(props: ComponentProps<typeof PopoverBase.PopoverTrigger>) {
  const Trigger = useMobileTrigger() ?? PopoverBase.PopoverTrigger
  return <Trigger {...props} />
}

export function DropdownMenuTrigger(props: ComponentProps<typeof MenuBase.DropdownMenuTrigger>) {
  const Trigger = useMobileTrigger() ?? MenuBase.DropdownMenuTrigger
  return <Trigger {...props} />
}

export function DialogClose(props: ComponentProps<typeof DialogBase.DialogClose>) {
  const { mobile } = useContext(OverlayContext)
  const page = useSheetPage()
  const Close = !mobile ? DialogBase.DialogClose : page ? SheetPageClose : DrawerClose
  return <Close {...props} />
}

export function DialogTitle({ asChild, ...props }: ComponentProps<typeof DialogBase.DialogTitle>) {
  const { mobile } = useContext(OverlayContext)
  const page = useSheetPage()
  if (!mobile) return <DialogBase.DialogTitle asChild={asChild} {...props} />
  // A page is titled in its own bar, where the way back is; its title stays for screen readers.
  if (page) return <h2 data-slot="dialog-title" {...props} className={cn(props.className, "sr-only")} />
  return <DrawerPrimitive.Title data-slot="dialog-title" asChild={asChild} {...props} />
}

export function DialogDescription({ asChild, ...props }: ComponentProps<typeof DialogBase.DialogDescription>) {
  const { mobile } = useContext(OverlayContext)
  const page = useSheetPage()
  if (!mobile) return <DialogBase.DialogDescription asChild={asChild} {...props} />
  if (page) return <p data-slot="dialog-description" {...props} />
  return <DrawerPrimitive.Description data-slot="dialog-description" asChild={asChild} {...props} />
}

/** `pageTitle` names the dialog in the bar of the page it becomes when it opens from inside a phone's sheet. */
export function DialogContent({
  showCloseButton = true,
  pageTitle,
  children,
  ...props
}: ComponentProps<typeof DialogBase.DialogContent> & { pageTitle?: string }) {
  const { mobile } = useContext(OverlayContext)
  if (!mobile)
    return (
      <DialogBase.DialogContent showCloseButton={showCloseButton} {...props}>
        {children}
      </DialogBase.DialogContent>
    )
  return (
    <PublicDrawerContent pageTitle={pageTitle} {...props}>
      {children}
    </PublicDrawerContent>
  )
}

export function PopoverContent({
  drawerTitle,
  children,
  ...props
}: ComponentProps<typeof PopoverBase.PopoverContent> & { drawerTitle: string }) {
  const { mobile } = useContext(OverlayContext)
  if (!mobile) return <PopoverBase.PopoverContent {...props}>{children}</PopoverBase.PopoverContent>
  const {
    align,
    alignOffset,
    side,
    sideOffset,
    arrowPadding,
    collisionPadding,
    avoidCollisions,
    collisionBoundary,
    sticky,
    hideWhenDetached,
    updatePositionStrategy,
    onOpenAutoFocus,
    onPointerEnter,
    onPointerLeave,
    onFocusCapture,
    onBlurCapture,
    "aria-labelledby": labelledBy,
    ...contentProps
  } = props
  return (
    <PublicDrawerContent {...contentProps} title={drawerTitle} aria-describedby={undefined}>
      {children}
    </PublicDrawerContent>
  )
}

export function DropdownMenuContent({
  drawerTitle,
  children,
  ...props
}: ComponentProps<typeof MenuBase.DropdownMenuContent> & { drawerTitle: string }) {
  const { mobile } = useContext(OverlayContext)
  if (!mobile) return <MenuBase.DropdownMenuContent {...props}>{children}</MenuBase.DropdownMenuContent>
  const {
    align,
    alignOffset,
    side,
    sideOffset,
    collisionPadding,
    avoidCollisions,
    collisionBoundary,
    sticky,
    hideWhenDetached,
    loop,
    ...contentProps
  } = props
  return (
    <PublicDrawerContent {...contentProps} title={drawerTitle} aria-describedby={undefined}>
      <div className="public-bottom-menu">{children}</div>
    </PublicDrawerContent>
  )
}

/** A title at the top of a menu. A drawer already shows its `drawerTitle` in its heading, so it leaves this out. */
export function DropdownMenuTitle(props: ComponentProps<"div">) {
  const { mobile } = useContext(OverlayContext)
  return mobile ? null : <div {...props} />
}

export function DropdownMenuItem({
  asChild,
  onSelect,
  disabled,
  className,
  ...props
}: Pick<
  ComponentProps<typeof MenuBase.DropdownMenuItem>,
  "asChild" | "onSelect" | "disabled" | "className" | "children" | "variant"
>) {
  const { mobile, close } = useContext(OverlayContext)
  if (!mobile)
    return (
      <MenuBase.DropdownMenuItem
        asChild={asChild}
        onSelect={onSelect}
        disabled={disabled}
        className={className}
        {...props}
      />
    )
  const { variant, ...itemProps } = props
  const Item = asChild ? Slot.Root : "button"
  return (
    <Item
      {...itemProps}
      type={asChild ? undefined : "button"}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      data-variant={variant}
      className={cn(className, "public-bottom-menu-item")}
      onClick={(event) => {
        if (disabled) {
          event.preventDefault()
          return
        }
        const selection = new Event("select", { cancelable: true })
        onSelect?.(selection)
        if (!selection.defaultPrevented) close()
      }}
    />
  )
}

export function DropdownMenuSeparator(props: ComponentProps<typeof MenuBase.DropdownMenuSeparator>) {
  const { mobile } = useContext(OverlayContext)
  return mobile ? <div role="separator" {...props} /> : <MenuBase.DropdownMenuSeparator {...props} />
}
