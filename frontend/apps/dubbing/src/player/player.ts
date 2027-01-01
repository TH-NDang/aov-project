/** What is said when: one line of the new voice, at the pace that makes it fit. */
export type Voice = { line: string; start: number; lasts: number; url: string }

export type Mode = "dub" | "original"

type Playing = { source: AudioBufferSourceNode; gain: GainNode; offset: number; at: number; voice: Voice }

const AHEAD = 1.2
const LOAD_AHEAD = 12
const KEPT_SOUNDS = 80
const VOICE_LEVEL = 1.7
/** How far the background steps back while someone speaks, close to what the finished file does. */
const DUCKED = 0.42

/**
 * Plays a dubbed video without making one first. The picture is the clock: the old background runs beside it in an
 * element of its own, and each line of the new voice is started at its moment. In "original" the video is simply heard.
 */
export class Player {
  mode: Mode = "dub"
  playing = false
  private video: HTMLVideoElement | null = null
  private bed: HTMLAudioElement | null = null
  private context: AudioContext | null = null
  private bedGain: GainNode | null = null
  private voiceOut: AudioNode | null = null
  private voices: Voice[] = []
  private bedVolume = 1
  private sounds = new Map<string, Promise<AudioBuffer | null> | AudioBuffer | null>()
  private at = new Map<string, Playing>()
  private until: number | null = null
  private timer = 0
  private listeners = new Set<() => void>()

  /** Takes the two elements of the page; returns what lets go of them. */
  attach(video: HTMLVideoElement, bed: HTMLAudioElement) {
    this.video = video
    this.bed = bed
    const stop = new AbortController()
    const on = (name: string, act: () => void) => video.addEventListener(name, act, { signal: stop.signal })
    on("play", () => this.started())
    on("playing", () => this.started())
    on("pause", () => this.stopped())
    on("ended", () => this.stopped())
    on("waiting", () => this.hush())
    on("seeking", () => this.hush())
    on("seeked", () => this.keepUp())
    this.applyMode()
    return () => {
      stop.abort()
      this.stopped()
      void this.context?.close()
      this.context = this.bedGain = this.voiceOut = null
      this.video = this.bed = null
    }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private tell() {
    this.listeners.forEach((listener) => listener())
  }

  get time() {
    return this.video?.currentTime ?? 0
  }

  /** Whether it plays one line only, and stops at its end. */
  get oneLine() {
    return this.until !== null
  }

  setScript(voices: Voice[], bedVolume: number) {
    this.voices = voices
    this.bedVolume = bedVolume
    const wanted = new Map(voices.map((voice) => [voice.line, voice]))
    for (const [line, { voice }] of this.at) {
      const now = wanted.get(line)
      if (now?.url !== voice.url || now.start !== voice.start) this.silence(line)
    }
    this.keepUp()
  }

  setMode(mode: Mode) {
    if (mode === this.mode) return
    this.mode = mode
    this.applyMode()
    this.tell()
  }

  private applyMode() {
    if (!this.video) return
    this.video.muted = this.mode === "dub"
    if (this.mode === "original") {
      this.hush()
    } else this.keepUp()
  }

  play(from?: number, until?: number) {
    if (!this.video) return
    this.wakeSound()
    if (from !== undefined) this.video.currentTime = from
    else if (this.video.ended) this.video.currentTime = 0
    this.until = until ?? null
    // A browser refuses to play now and then, such as while the file is being changed; the button then stays as it was.
    this.video.play().catch(() => this.stopped())
  }

  pause() {
    this.video?.pause()
    this.stopped()
    this.until = null
  }

  toggle() {
    if (this.playing) this.pause()
    else this.play()
  }

  seek(time: number) {
    if (!this.video) return
    this.until = null
    this.video.currentTime = Math.min(Math.max(time, 0), this.video.duration || time)
  }

  /** Sound may only start after a press, so the graph is built at the first one. */
  private wakeSound() {
    if (!this.context && this.bed) {
      const context = new AudioContext()
      const limiter = new DynamicsCompressorNode(context, { threshold: -4, ratio: 12, attack: 0.002, release: 0.1 })
      limiter.connect(context.destination)
      this.bedGain = new GainNode(context, { gain: this.bedVolume })
      context.createMediaElementSource(this.bed).connect(this.bedGain).connect(limiter)
      this.voiceOut = limiter
      this.context = context
    }
    void this.context?.resume()
  }

  private started() {
    if (!this.playing) {
      this.playing = true
      this.timer = window.setInterval(() => this.keepUp(), 80)
      this.tell()
    }
    this.keepUp()
  }

  private stopped() {
    window.clearInterval(this.timer)
    this.hush()
    if (this.playing) {
      this.playing = false
      this.tell()
    }
  }

  private hush() {
    this.bed?.pause()
    for (const line of [...this.at.keys()]) this.silence(line)
  }

  private silence(line: string) {
    const playing = this.at.get(line)
    if (!playing || !this.context) return
    this.at.delete(line)
    playing.gain.gain.setTargetAtTime(0, this.context.currentTime, 0.01)
    playing.source.stop(this.context.currentTime + 0.05)
  }

  /** Brings the background and the voices in line with the picture. */
  private keepUp() {
    const { video, bed, context } = this
    if (!video || !this.playing || video.seeking || video.readyState < 3) return
    const now = video.currentTime
    if (this.until !== null && now >= this.until) {
      this.pause()
      return
    }
    if (this.mode === "original" || !context || !bed) return
    if (Math.abs(bed.currentTime - now) > 0.12) bed.currentTime = now
    if (bed.paused && now < (bed.duration || Infinity)) bed.play().catch(() => undefined)

    let speaking = false
    for (const voice of this.voices) {
      const end = voice.start + voice.lasts
      if (end <= now || voice.start > now + LOAD_AHEAD) continue
      const sound = this.sound(voice.url)
      if (voice.start <= now) speaking ||= this.at.has(voice.line)
      if (voice.start > now + AHEAD) continue
      const playing = this.at.get(voice.line)
      if (playing) {
        const heard = playing.offset + (context.currentTime - playing.at)
        if (Math.abs(voice.start + heard - now) < 0.1) continue
        this.silence(voice.line)
      }
      if (sound) this.start(voice, sound, now)
    }
    const level = this.bedVolume * (speaking ? DUCKED : 1)
    this.bedGain?.gain.setTargetAtTime(level, context.currentTime, speaking ? 0.03 : 0.2)
  }

  private start(voice: Voice, sound: AudioBuffer, now: number) {
    const context = this.context!
    const wait = Math.max(0, voice.start - now)
    const offset = Math.max(0, now - voice.start)
    const from = context.currentTime + wait
    const end = from + voice.lasts - offset
    const source = new AudioBufferSourceNode(context, { buffer: sound })
    const gain = new GainNode(context, { gain: VOICE_LEVEL })
    source.connect(gain).connect(this.voiceOut!)
    // A line cut where the next one starts fades instead of clicking.
    if (sound.duration > voice.lasts + 0.01) {
      gain.gain.setValueAtTime(VOICE_LEVEL, Math.max(from, end - 0.05))
      gain.gain.linearRampToValueAtTime(0, end)
    }
    source.start(from, offset)
    source.stop(end)
    const playing: Playing = { source, gain, offset: offset - wait, at: context.currentTime, voice }
    this.at.set(voice.line, playing)
    source.onended = () => {
      if (this.at.get(voice.line) === playing) this.at.delete(voice.line)
    }
  }

  /** The sound of a line if it is here already; otherwise it is fetched. */
  private sound(url: string): AudioBuffer | null {
    const kept = this.sounds.get(url)
    if (kept instanceof AudioBuffer) return kept
    if (kept === undefined && this.context) {
      const context = this.context
      const coming = fetch(url)
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))))
        .then((bytes) => context.decodeAudioData(bytes))
        .catch(() => null)
      this.sounds.set(url, coming)
      void coming.then((sound) => {
        if (sound) this.sounds.set(url, sound)
        // Forgotten, so that it is asked for again the next time the line comes up.
        else window.setTimeout(() => this.sounds.delete(url), 2000)
      })
      for (const old of [...this.sounds.keys()].slice(0, -KEPT_SOUNDS)) this.sounds.delete(old)
    }
    return null
  }
}
