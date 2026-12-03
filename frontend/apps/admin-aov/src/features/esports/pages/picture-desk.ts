import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { Catalog, PictureReading } from "@aov/community-contracts"
import { useMutation } from "@tanstack/react-query"
import { tournamentApi } from "@/features/tournaments/api/tournament-api"
import { errorMessage } from "@/lib/api/errors"
import { CaptureRefused, FrameCapture, canCaptureFrames } from "../components/game/frame-capture"
import { pictureThings, sentScale, wholeRegion, type PictureThing, type Region } from "../model/picture-reading"

/** A picture to read: the frame of the video taken here, or an image pasted or chosen. */
export type Picture = { canvas: HTMLCanvasElement; url: string; width: number; height: number }

/** Whether arcana names are read as well; slower, so it is asked for and remembered in this browser. */
const TEXT_KEY = "esp-picture-text"

const savedText = () => {
  try {
    return localStorage.getItem(TEXT_KEY) === "1"
  } catch {
    return false
  }
}

const blobOf = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Không tạo được ảnh."))), type, quality),
  )

/** The region as it is sent: cut out, shrunk to what the reader reads at most. */
async function cutOut(canvas: HTMLCanvasElement, region: Region) {
  const scale = sentScale(region)
  const out = document.createElement("canvas")
  out.width = Math.max(1, Math.round(region.width * scale))
  out.height = Math.max(1, Math.round(region.height * scale))
  out.getContext("2d")!.drawImage(canvas, region.x, region.y, region.width, region.height, 0, 0, out.width, out.height)
  return blobOf(out, "image/jpeg", 0.92)
}

const isAborted = (error: unknown) => error instanceof DOMException && error.name === "AbortError"

/** How long the dialog takes to fade away, so a picture taken again does not show it. */
const DIALOG_FADE_MS = 300

/**
 * The picture of the desk and what was read in it. A new picture is read whole at once; a region drawn on it is read
 * again by itself. The reading outlives the dialog, so its things stay at hand while they are dropped into the game.
 */
export function usePictureDesk(catalog: Catalog | undefined) {
  const capture = useRef<FrameCapture | null>(null)
  const [open, setOpen] = useState(false)
  const [picture, setPicture] = useState<Picture | null>(null)
  const [region, setRegion] = useState<Region | null>(null)
  const [text, setText] = useState(savedText)
  const [problem, setProblem] = useState<string | null>(null)
  const [taking, setTaking] = useState(false)
  const [answer, setAnswer] = useState<{ reading: PictureReading; region: Region } | null>(null)
  const [used, setUsed] = useState<ReadonlySet<string>>(new Set())
  const latest = useRef<AbortController | null>(null)
  const read = useMutation({
    mutationFn: async ({ blob, signal, words }: { blob: Blob; signal: AbortSignal; words: boolean }) =>
      tournamentApi.readPicture(blob, catalog!.resolvedContext!, words, signal),
    meta: { silent: true },
  })

  // The share of the tab ends with the desk, and so does every picture of it.
  useEffect(
    () => () => {
      capture.current?.stop()
      latest.current?.abort()
    },
    [],
  )
  useEffect(() => (picture ? () => URL.revokeObjectURL(picture.url) : undefined), [picture])

  const readRegion = async (shown: Picture, part: Region, words: boolean) => {
    latest.current?.abort()
    const controller = new AbortController()
    latest.current = controller
    if (!catalog?.resolvedContext) return setProblem("Danh mục của ván chưa tải xong. Thử lại sau giây lát.")
    setProblem(null)
    try {
      const blob = await cutOut(shown.canvas, part)
      const reading = await read.mutateAsync({ blob, signal: controller.signal, words })
      if (latest.current !== controller) return
      setAnswer({ reading, region: part })
      setUsed(new Set())
    } catch (failure) {
      if (!isAborted(failure) && latest.current === controller) setProblem(errorMessage(failure))
    }
  }

  const markUsed = useCallback((thing: PictureThing) => setUsed((current) => new Set(current).add(thing.key)), [])

  /**
   * Takes the frame the video shows, before the dialog covers it, and opens the dialog with it. Where the browser
   * cannot take it, the dialog opens for a picture to be pasted or chosen.
   */
  const take = async (element: Element | null) => {
    if (taking) return
    setProblem(null)
    if (element && canCaptureFrames()) {
      setTaking(true)
      try {
        capture.current ??= new FrameCapture()
        await show(await capture.current.grab(element))
      } catch (failure) {
        setProblem(failure instanceof CaptureRefused ? failure.message : errorMessage(failure))
      } finally {
        setTaking(false)
      }
    }
    setOpen(true)
  }

  const show = async (canvas: HTMLCanvasElement) => {
    const url = URL.createObjectURL(await blobOf(canvas, "image/jpeg", 0.9))
    const next = { canvas, url, width: canvas.width, height: canvas.height }
    const whole = wholeRegion(canvas.width, canvas.height)
    setPicture(next)
    setRegion(whole)
    setAnswer(null)
    void readRegion(next, whole, text)
  }

  return {
    open,
    picture,
    region,
    text,
    problem,
    reading: read.isPending,
    taking,
    /** What the latest reading found, named by the catalogue of the game on the desk. */
    things: useMemo<PictureThing[]>(
      () => (answer && catalog ? pictureThings(answer.reading, catalog, answer.region) : []),
      [answer, catalog],
    ),
    missingIcons: answer?.reading.missingIcons ?? 0,
    /** Things already dropped into the game from this reading. */
    used,
    canCapture: canCaptureFrames(),
    ready: !!catalog?.resolvedContext,
    setOpen,
    take,
    /** Takes the frame again once the dialog is out of the picture. */
    retake: async (element: Element | null) => {
      setOpen(false)
      await new Promise((resolve) => setTimeout(resolve, DIALOG_FADE_MS))
      await take(element)
    },
    /** A picture pasted, dropped or chosen. */
    openFile: async (file: Blob) => {
      if (!file.type.startsWith("image/")) return setProblem("Chỉ nhận ảnh PNG, JPEG hoặc WebP.")
      try {
        const bitmap = await createImageBitmap(file)
        const canvas = document.createElement("canvas")
        canvas.width = bitmap.width
        canvas.height = bitmap.height
        canvas.getContext("2d")!.drawImage(bitmap, 0, 0)
        bitmap.close()
        await show(canvas)
      } catch {
        setProblem("Không mở được ảnh này.")
      }
    },
    /** Reads one region of the picture, or the whole picture again. */
    choose: (part: Region) => {
      if (!picture) return
      setRegion(part)
      void readRegion(picture, part, text)
    },
    /** Reads arcana names as well, or no more; the picture is read again either way. */
    setText: (words: boolean) => {
      setText(words)
      try {
        localStorage.setItem(TEXT_KEY, words ? "1" : "0")
      } catch {
        // A browser that keeps nothing asks again next time.
      }
      if (picture && region) void readRegion(picture, region, words)
    },
    markUsed,
    /** Forgets the picture and its things. */
    clear: () => {
      latest.current?.abort()
      setPicture(null)
      setRegion(null)
      setAnswer(null)
      setProblem(null)
      setOpen(false)
    },
  }
}

export type PictureDesk = ReturnType<typeof usePictureDesk>
