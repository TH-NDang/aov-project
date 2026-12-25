import { useEffect } from "react"
import { useStore } from "zustand"
import { useShallow } from "zustand/react/shallow"
import { useSession } from "../auth/auth-gate"
import { draftKey, draftRepository } from "./draft-store"

/** The part of a key that changes from form to form, from the end of the prefix to the closing quote. */
const formOf = (key: string, opening: string) =>
  key.startsWith(opening) ? (JSON.parse(key) as string[])[3]! : undefined

/** The forms under a prefix that hold edits this account has not sent to the server, on this device. */
export function useUnsavedForms(prefix: string): string[] {
  const actor = useSession().actor
  const opening = actor ? draftKey(actor.issuer, actor.subject, prefix).slice(0, -2) : null
  useEffect(() => void draftRepository.list(), [])
  return useStore(
    draftRepository.store,
    useShallow(({ slots, onDevice }) => {
      if (opening === null) return []
      const keys = new Set([...onDevice, ...Object.keys(slots)])
      return [...keys].flatMap((key) => {
        const slot = slots[key]
        // A slot that was read knows whether its record is still there.
        const unsaved = slot?.ready ? !!slot.record : onDevice.includes(key)
        return (unsaved && formOf(key, opening)) || []
      })
    }),
  )
}
