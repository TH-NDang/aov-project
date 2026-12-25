import { useMemo } from "react"
import { ExternalLink, Mail, Pencil } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import { publicSiteUrl } from "@aov/ui/lib/public-site-url"
import { QueueFoot } from "@/components/work-queue/queue-foot"
import { ContactImage } from "@/features/media/components/library/contact-image"
import { usePublicHeroes, type PublicHero } from "@/lib/public-heroes"
import type { Feedback } from "../api/feedback-api"
import { EntryHead } from "./entry-head"
import { editorOf, readFeedback } from "./feedback-text"
import { feedbackName, TOPIC_NAMES } from "./inbox-model"
import { LinkedText } from "../components/linked-text"

const WIKI_URL = publicSiteUrl(import.meta.env?.VITE_WIKI_URL, 5173, window.location.origin)

const byCode = (heroes: PublicHero[]) => new Map(heroes.map((hero) => [hero.code, hero]))

/** What a reader of the Wiki suggests, one change under another, with the page it is about and where to change it. */
export function FeedbackDetail({ feedback, onDone }: { feedback: Feedback; onDone: () => void }) {
  const heroes = usePublicHeroes(byCode).data
  const words = useMemo(() => readFeedback(feedback.message), [feedback.message])
  const title = feedbackName(feedback, words)
  const editor = editorOf(words, (code) => heroes?.get(code))
  return (
    <>
      <div className="que-detail-body">
        <EntryHead kind={TOPIC_NAMES[feedback.topic]} title={title} from={feedback.name} at={feedback.createdAt} />
        {words.changes.map((change, index) => (
          <section key={index} className="grid gap-1">
            {change.label && <h3 className="type-label inb-soft">{change.label}</h3>}
            <LinkedText text={change.text} />
          </section>
        ))}
        {feedback.assetId && feedback.versionId && (
          <ContactImage assetId={feedback.assetId} versionId={feedback.versionId} />
        )}
      </div>
      <QueueFoot main={{ label: "Đã xử lý", onClick: onDone }}>
        {editor && (
          <Button asChild variant="ghost">
            <Link to={editor}>
              <Pencil aria-hidden /> Sửa mục này
            </Link>
          </Button>
        )}
        <Button asChild variant="ghost">
          <a
            href={`mailto:${feedback.email}?subject=${encodeURIComponent(`AthaHub: ${title}`)}`}
            title={feedback.email}
          >
            <Mail aria-hidden /> Trả lời
          </a>
        </Button>
        {words.path && (
          <Button asChild variant="ghost" size="icon">
            <a
              href={`${WIKI_URL}${words.path}`}
              target="_blank"
              rel="noreferrer"
              aria-label="Mở trên Wiki"
              title="Mở trên Wiki"
            >
              <ExternalLink aria-hidden />
            </a>
          </Button>
        )}
      </QueueFoot>
    </>
  )
}
