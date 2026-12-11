import { WikiImage } from "./wiki-image"
import "./form-faces.css"

/**
 * A hero's picture in a small frame: one picture, or for a hero with forms (ADR-024) that stands for several of them,
 * each form's own picture side by side in the same frame, in the forms' order. The game tells its forms apart by their
 * pictures, so a list never shows one form's picture for another. It fills the frame its parent draws.
 */
export function FormFaces({
  images,
  frameWidth,
  className,
}: {
  images: readonly (string | undefined)[]
  frameWidth: number
  className?: string
}) {
  const shown = [...new Set(images.filter((image): image is string => !!image))]
  if (shown.length <= 1)
    return shown[0] ? <WikiImage className={className} frameWidth={frameWidth} src={shown[0]} alt="" /> : null
  return (
    <span className={["wiki-form-faces", className].filter(Boolean).join(" ")}>
      {shown.map((image) => (
        <WikiImage key={image} className="wiki-form-faces-slice" frameWidth={frameWidth} src={image} alt="" />
      ))}
    </span>
  )
}
