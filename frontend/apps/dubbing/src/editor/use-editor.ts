import { createContext, use, useCallback, useEffect, useMemo, useState } from "react"
import { addLine, changeDub, changeVoice, mergeWithNext, removeLine, splitLine, type Step } from "@/model/edits"
import { lineState } from "@/model/line-state"
import { dubOf, takeOf, type Lang, type Project, type VoiceChoice } from "@/model/project"
import { versionsOf } from "@/model/voices"
import { useFrame, usePlayer, voicesOf } from "@/player/use-player"
import type { Editing } from "./use-project"

/** Everything the parts of the editor share: the project, the language on screen, the line in hand, and what to do. */
export function useEditorState(editing: Editing & { project: Project }) {
  const { project, jobs, change, ask } = editing
  const [chosen, setLang] = useState<Lang>(project.targets[0]!)
  const lang = project.targets.includes(chosen) ? chosen : project.targets[0]!
  const [selected, setSelected] = useState<string | null>(project.lines[0]?.id ?? null)
  const [addingVoice, setAddingVoice] = useState(false)
  const { player, video, bed } = usePlayer(project, lang)
  const { lines } = project
  const line = lines.find(({ id }) => id === selected) ?? lines[0]

  // While it plays, the line being said is the line in hand, unless someone is writing or has one line played.
  useFrame(player, (time) => {
    if (!player.playing || player.oneLine || document.activeElement instanceof HTMLTextAreaElement) return
    const said = lines.findLast((one) => one.start <= time + 0.05)
    if (said && said.id !== selected) setSelected(said.id)
  })

  const select = useCallback(
    (id: string) => {
      setSelected(id)
      const picked = lines.find((one) => one.id === id)
      if (picked && !(player.time >= picked.start && player.time < picked.end)) player.seek(picked.start)
    },
    [lines, player],
  )

  /** Plays one line from its start to where it ends, in the voice being listened to. */
  const playLine = useCallback(
    (id: string) => {
      const picked = lines.find((one) => one.id === id)
      if (!picked) return
      setSelected(id)
      const voice = player.mode === "dub" && voicesOf(project, lang).find((one) => one.line === id)
      player.play(picked.start, voice ? picked.start + voice.lasts + 0.1 : picked.end + 0.1)
    },
    [lang, lines, player, project],
  )

  /** Plays what the narrator said in one line. */
  const playOriginal = useCallback(
    (id: string) => {
      const picked = lines.find((one) => one.id === id)
      if (!picked) return
      setSelected(id)
      player.setMode("original")
      player.play(picked.start, picked.end + 0.1)
    },
    [lines, player],
  )

  const commands = useMemo(() => {
    const add = (step: (Step & { added: string }) | null) => {
      if (!step) return
      change(step)
      setSelected(step.added)
    }
    return {
      split: (id: string) => add(splitLine(project, id, player.time)),
      addAt: (time: number) => add(addLine(project, time)),
      merge: (id: string) => change(mergeWithNext(project, id)),
      remove(id: string) {
        const index = lines.findIndex((one) => one.id === id)
        change(removeLine(project, id))
        setSelected(lines[index + 1]?.id ?? lines[index - 1]?.id ?? null)
      },
      speak: (id: string) => ask({ kind: "speak", lang, lines: [id], again: true }),
      translate: (id: string) => ask({ kind: "translate", lang, lines: [id] }),
      /** A take brings the words and the mood it was made with back along. */
      pickTake(id: string, take: string) {
        const dub = dubOf(project, lang, id)
        const picked = dub.takes?.find((one) => one.id === take)
        if (!picked) return
        const other = dub.text && dub.text !== picked.text ? dub.text : dub.other
        change(changeDub(project, lang, id, { take, text: picked.text, mood: picked.mood, other }))
      },
      chooseVoice: (voice: VoiceChoice) => change(changeVoice(project, lang, voice)),
      step(by: 1 | -1) {
        const index = lines.findIndex((one) => one.id === line?.id)
        const next = lines[index + by]
        if (next) select(next.id)
      },
    }
  }, [ask, change, lang, line?.id, lines, player, project, select])

  // A line taken away by an undo leaves its place to the first one.
  useEffect(() => {
    if (selected && !lines.some(({ id }) => id === selected)) setSelected(lines[0]?.id ?? null)
    if (!selected && lines[0]) setSelected(lines[0].id)
  }, [lines, selected])

  const states = useMemo(
    () => lines.map((_, index) => lineState(project, lang, index, jobs)),
    [jobs, lang, lines, project],
  )

  const versions = useMemo(() => versionsOf(project, lang, jobs), [jobs, lang, project])

  return {
    ...editing,
    ...commands,
    versions,
    /** Whether the person is choosing another voice to have the video said in. */
    addingVoice,
    setAddingVoice,
    lang,
    setLang,
    line,
    states,
    select,
    playLine,
    playOriginal,
    player,
    video,
    bed,
    canSpeak: (id: string) => Boolean(dubOf(project, lang, id).text?.trim()),
    hasVoice: (id: string) => Boolean(takeOf(dubOf(project, lang, id))),
  }
}

export type Editor = ReturnType<typeof useEditorState>

export const EditorContext = createContext<Editor | null>(null)

export function useEditor(): Editor {
  const editor = use(EditorContext)
  if (!editor) throw new Error("useEditor outside of the editor")
  return editor
}
