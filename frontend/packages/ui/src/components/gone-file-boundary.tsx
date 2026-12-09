import { Component, type ReactNode } from "react"
import { isGoneFile, loadAnew } from "../lib/new-release"

type GoneFileBoundaryProps = {
  /** Where the tab notes the releases it has loaded the page anew for (`@aov/ui/lib/new-release`). */
  storageKey: string
  /** The page the reader is on; going to another one draws it afresh. */
  place: string
  /** Whether loading the page anew by itself would cost the reader something, such as a video that is playing. */
  holds?: () => boolean
  /** What shows while the page is loaded anew. */
  leaving?: ReactNode
  /** What shows where the page is not loaded anew by itself, with the way to do it. */
  failed: (loadPageAnew: () => void) => ReactNode
  children: ReactNode
}

type GoneFileBoundaryState = {
  place: string
  /** What went wrong in the page, and for a file that is gone, once it is known, whether the page leaves for it. */
  caught: null | { error: unknown; gone: boolean; decided: boolean; leaving: boolean }
}

const loadPageAnew = () => location.reload()

/**
 * Keeps a page whose code could not be had from emptying the whole app: a tab that stays open while two releases come
 * out finds the files of its own gone. The page is loaded anew once per release, unless `holds` says the reader would
 * lose something; then, and where that did not bring the file either, `failed` offers it. Other errors go on up.
 */
export class GoneFileBoundary extends Component<GoneFileBoundaryProps, GoneFileBoundaryState> {
  state: GoneFileBoundaryState = { place: this.props.place, caught: null }

  static getDerivedStateFromError(error: unknown): Partial<GoneFileBoundaryState> {
    return { caught: { error, gone: isGoneFile(error), decided: false, leaving: false } }
  }

  static getDerivedStateFromProps(props: GoneFileBoundaryProps, state: GoneFileBoundaryState) {
    return props.place === state.place ? null : { place: props.place, caught: null }
  }

  componentDidCatch(error: unknown) {
    if (!isGoneFile(error)) return
    const leaving = !this.props.holds?.() && loadAnew(this.props.storageKey)
    this.setState({ caught: { error, gone: true, decided: true, leaving } })
  }

  render() {
    const { caught } = this.state
    if (!caught) return this.props.children
    if (!caught.gone) throw caught.error
    if (!caught.decided || caught.leaving) return this.props.leaving ?? null
    return this.props.failed(loadPageAnew)
  }
}
