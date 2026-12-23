import * as React from "react"
import { createContext, useContext, useState, type ReactNode } from "react"

const STORAGE_KEY = "aov-admin:hotkeys-enabled"
const HotkeysContext = createContext({ enabled: true, setEnabled: (_enabled: boolean) => {} })

/** Where a key belongs to what is being typed or chosen, not to the page. */
const TYPING = "input:not([type=checkbox], [type=radio]), textarea, select, [contenteditable=true]"
const OVERLAY = "[role=dialog], [role=alertdialog], [role=menu], [role=listbox]"

/** True while the page may answer a plain key itself: nothing is being typed and nothing lies over the page. */
export const pageHasKeys = (target: Element) => !target.closest(TYPING) && !document.querySelector(OVERLAY)

export function HotkeysProvider({ children }: { children: ReactNode }) {
  const [enabled, updateEnabled] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) !== "false"
    } catch {
      return true
    }
  })
  const setEnabled = (value: boolean) => {
    updateEnabled(value)
    try {
      localStorage.setItem(STORAGE_KEY, String(value))
    } catch {
      /* Preferences still work for this session. */
    }
  }
  return React.createElement(HotkeysContext.Provider, { value: { enabled, setEnabled } }, children)
}

export const useHotkeys = () => useContext(HotkeysContext)
