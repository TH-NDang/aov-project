import { useEffect, useRef, useState } from "react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import { useWikiText } from "../context/wiki-context"
import { WikiIcon } from "./wiki-icon"
import "./wiki-page-menu.css"

/**
 * The "more" button of a page of its own on a phone: sharing the page and copying its link. The account and settings
 * stay on the section pages.
 */
export function WikiPageMenu() {
  const t = useWikiText()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function"
  useEffect(() => () => window.clearTimeout(timer.current), [])

  function change(next: boolean) {
    setOpen(next)
    if (!next) setCopied(false)
  }

  return (
    <DropdownMenu open={open} onOpenChange={change}>
      <DropdownMenuTrigger className="wiki-compact-button" aria-label={t("Tùy chọn trang", "Page options")}>
        <WikiIcon name="dots" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="wiki-page-menu"
        drawerTitle={t("Tùy chọn trang", "Page options")}
      >
        {canShare && (
          <DropdownMenuItem
            className="wiki-page-menu-item"
            onSelect={() => void navigator.share({ title: document.title, url: window.location.href }).catch(() => {})}
          >
            <WikiIcon name="share" size={20} />
            {t("Chia sẻ", "Share")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          className="wiki-page-menu-item"
          onSelect={(event) => {
            // The menu stays a moment to say the link is copied, then closes.
            event.preventDefault()
            void navigator.clipboard?.writeText(window.location.href).then(() => {
              setCopied(true)
              window.clearTimeout(timer.current)
              timer.current = window.setTimeout(() => change(false), 900)
            })
          }}
        >
          <WikiIcon name={copied ? "check" : "copy"} size={20} />
          <span aria-live="polite">
            {copied ? t("Đã sao chép liên kết", "Link copied") : t("Sao chép liên kết", "Copy link")}
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
