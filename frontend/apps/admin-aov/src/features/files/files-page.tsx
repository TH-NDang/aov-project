import { Navigate, useLocation, useSearchParams } from "react-router"
import { ImageLibraryPage } from "../media/pages/image-library-page"
import { movedMediaPart } from "../media/model/media-location"

/** The images of the site. Parts this address used to hold beside them have addresses of their own. */
export function FilesPage() {
  const [params] = useSearchParams()
  const { hash } = useLocation()
  const moved = movedMediaPart(params)
  return moved ? <Navigate to={moved + hash} replace /> : <ImageLibraryPage />
}
