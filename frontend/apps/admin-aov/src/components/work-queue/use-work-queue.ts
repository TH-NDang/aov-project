import { useCallback, useMemo, useRef, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { errorMessage } from "@/lib/api/errors"
import { failedText, type Written } from "./write-each"

/** How long the message that takes a step back stays on screen. */
const UNDO_MS = 8000
/** One message at a time: the next step replaces the one before it, and Ctrl Z still reaches the older ones. */
const TOAST = "queue-step"
const FAILED = "queue-failed"
const SCOPE = { id: "work-queue" }
const NONE: ReadonlySet<string> = new Set()

export interface QueueStep<T> {
  /** The entries the step is about; they leave the list as soon as it is asked for. */
  items: readonly T[]
  /** The entries stay where they are, changed; the step then writes what it saved into the list by itself. */
  keep?: boolean
  /** What the step did, once it is done. */
  done: string
  write: () => Promise<Written>
}

interface WorkQueueOptions<T> {
  rows: readonly T[]
  keyOf: (row: T) => string
  /** Reads the list and its counts again after a step. */
  refresh: () => Promise<unknown>
  /** Words a failure; the messages of the Wiki service by default. */
  errorText?: (error: unknown) => string
  /** Names what the list holds. Under another name it starts afresh: at its top, with nothing ticked. */
  listKey?: string
}

/** A set with some keys added or taken away; the same set when nothing changes. */
function withKeys(set: ReadonlySet<string>, keys: readonly string[], present: boolean): ReadonlySet<string> {
  if (keys.every((key) => set.has(key) === present)) return set
  const next = new Set(set)
  for (const key of keys)
    if (present) next.add(key)
    else next.delete(key)
  return next
}

/**
 * A list of waiting work with one entry open. A step takes its entries off the list at once and opens the next one,
 * while the write runs behind it; writes wait for each other, because two entries may change one record. A step that
 * fails puts its entries back, and a step that went through can be taken back.
 */
export function useWorkQueue<T>({ rows, keyOf, refresh, errorText = errorMessage, listKey = "" }: WorkQueueOptions<T>) {
  const compact = usePageLayout() === "compact"
  const [gone, setGone] = useState(NONE)
  const [ticked, setTicked] = useState(NONE)
  const [place, setPlace] = useState({ key: "", at: 0 })
  const [listed, setListed] = useState(listKey)
  if (listed !== listKey) {
    setListed(listKey)
    setPlace({ key: "", at: 0 })
    setTicked(NONE)
  }
  const undos = useRef<{ keys: string[]; undo: () => Promise<void> }[]>([])

  const items = useMemo(() => rows.filter((row) => !gone.has(keyOf(row))), [rows, gone, keyOf])
  const found = items.findIndex((row) => keyOf(row) === place.key)
  // An entry taken away elsewhere leaves its place to the one after it.
  const at = found >= 0 ? found : Math.min(place.at, items.length - 1)
  const current = items[at] as T | undefined
  const open = (index: number) => {
    const row = items[index]
    if (row) setPlace({ key: keyOf(row), at: index })
  }
  const position = compact ? "top-center" : undefined
  /** Reads the list again, then stops hiding the entries: what the new answer still lists is still waiting. */
  const settle = async (keys: readonly string[]) => {
    await refresh()
    setGone((set) => withKeys(set, keys, false))
  }

  const undoStep = useMutation({
    scope: SCOPE,
    mutationFn: (step: { keys: string[]; undo: () => Promise<void> }) => step.undo(),
    meta: { silent: true },
    onSuccess: (_, { keys }) => {
      toast.success("Đã hoàn tác", { id: TOAST, position })
      setPlace((now) => ({ ...now, key: keys[0] ?? now.key }))
      void settle(keys)
    },
    onError: (error) => {
      toast.error(`Chưa hoàn tác được: ${errorText(error)}`, { id: TOAST, position })
      void refresh()
    },
  })
  const undoMutation = useRef(undoStep.mutate)
  undoMutation.current = undoStep.mutate
  /** Takes the last step back; false when there is none left. */
  const undoLast = useCallback(() => {
    const last = undos.current.pop()
    if (last) undoMutation.current(last)
    return !!last
  }, [])

  const step = useMutation({
    scope: SCOPE,
    mutationFn: ({ write }: QueueStep<T>) => write(),
    meta: { silent: true },
    // The next write waits for this callback, so it starts the read and does not wait for it.
    onSuccess: ({ undo, failed }, { items: taken, done, keep }) => {
      const keys = taken.map(keyOf)
      if (failed) toast.error(failedText(failed, errorText), { id: FAILED, position })
      if (undo) undos.current.push({ keys, undo })
      toast.success(done, {
        id: TOAST,
        position,
        duration: UNDO_MS,
        action: undo && { label: "Hoàn tác", onClick: () => undoLast() },
      })
      // What failed is on screen as if it had been saved, so the list is read again for it.
      if (!keep || failed) void settle(keys)
    },
    onError: (error, { items: taken }) => {
      setGone((set) => withKeys(set, taken.map(keyOf), false))
      toast.error(errorText(error), { id: FAILED, position })
      void refresh()
    },
  })
  const run = (next: QueueStep<T>) => {
    if (next.keep) return step.mutate(next)
    const keys = next.items.map(keyOf)
    setGone((set) => withKeys(set, keys, true))
    setTicked((set) => withKeys(set, keys, false))
    if (current && keys.includes(keyOf(current))) {
      // The entry after the one taken opens next; at the end of the list, the one before it.
      const stays = (row: T) => !keys.includes(keyOf(row))
      const follower = items.slice(at).find(stays) ?? items.slice(0, at).reverse().find(stays)
      setPlace({ key: follower ? keyOf(follower) : "", at: items.slice(0, at).filter(stays).length })
    }
    step.mutate(next)
  }

  const tick = (row: T) => setTicked((set) => withKeys(set, [keyOf(row)], !set.has(keyOf(row))))
  return {
    items,
    keyOf,
    at,
    current,
    open,
    run,
    undoLast,
    tick,
    ticked: useMemo(() => items.filter((row) => ticked.has(keyOf(row))), [items, ticked, keyOf]),
    isTicked: (row: T) => ticked.has(keyOf(row)),
    tickAll: (all: readonly T[]) => setTicked(new Set(all.map(keyOf))),
    untick: () => setTicked(NONE),
  }
}

export type WorkQueue<T> = ReturnType<typeof useWorkQueue<T>>
