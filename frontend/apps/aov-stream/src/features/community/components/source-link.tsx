import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"

/** Where a line of a record comes from, as a small mark after its name, which it never leaves for a line of its own. */
export function SourceLink({ url }: { url: string }) {
  const { text } = useStreamLocale()
  return (
    <>
      {"\u00a0"}
      <Tip label={text("Nguồn đối chiếu", "Reference source")}>
        <a
          className="pf-row-source"
          href={url}
          target="_blank"
          rel="noreferrer"
          aria-label={text("Nguồn đối chiếu", "Reference source")}
        >
          <StreamIcon name="external" size={14} />
        </a>
      </Tip>
    </>
  )
}
