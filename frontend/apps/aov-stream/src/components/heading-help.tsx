import { InfoPip } from "@aov/ui/components/info-pip"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"

/** The "i" beside a heading: how to read what is under it, for a reader who asks. */
export function HeadingHelp({ children }: { children: string }) {
  const { text } = useStreamLocale()
  return (
    <Tip label={text("Cách đọc", "How to read it")} line={children}>
      <span className="tn-heading-help" role="img" tabIndex={0} aria-label={children}>
        <InfoPip size={14} />
      </span>
    </Tip>
  )
}
