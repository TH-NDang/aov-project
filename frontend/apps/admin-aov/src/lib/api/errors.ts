/** ProblemDetail shape returned by wiki-service (spec 03, section 44). */
export interface ProblemDetail {
  type?: string
  title?: string
  status: number
  detail?: string
  instance?: string
  code: string
  requestId?: string
  parameters?: Record<string, unknown>
  errors?: { path: string; code: string; message: string }[]
}

/** Error raised by the API layer. UI logic must branch on `code`, never on `detail`. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly problem: ProblemDetail

  constructor(problem: ProblemDetail) {
    super(problem.detail ?? problem.code)
    this.name = "ApiError"
    this.status = problem.status
    this.code = problem.code
    this.problem = problem
  }
}

export function isApiError(error: unknown, code?: string): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code)
}

/** Vietnamese messages keyed by stable error codes. */
const MESSAGES: Record<string, string> = {
  SOURCE_COLLECTION_CODE_TAKEN: "Đã có bộ tệp dùng mã này. Chọn mã khác.",
  SOURCE_COLLECTION_VERSION_CONFLICT: "Bộ tệp vừa được sửa ở nơi khác. Tải lại rồi sửa tiếp.",
  SOURCE_FILE_PATH_TAKEN: "Đường dẫn này đã có tệp khác trong bộ. Mở tệp đó và chọn Thay tệp nếu muốn thay.",
  SOURCE_FILE_VERSION_CONFLICT: "Tệp vừa thay đổi ở nơi khác. Tải lại rồi thử lại.",
  SOURCE_FILE_TYPE_NOT_ALLOWED: "Loại tệp này không được lưu trong kho riêng tư.",
  SOURCE_FILE_TOO_LARGE: "Tệp quá lớn để tải lên. Dùng công cụ đồng bộ dòng lệnh cho tệp lớn.",
  SOURCE_UPLOAD_REJECTED: "Tệp tải lên không khớp với tệp đã chọn (nội dung, dung lượng hoặc loại). Chọn lại tệp.",
  SOURCE_UPLOAD_NOT_UPLOADED: "Tệp chưa lên tới kho. Thử tải lên lại.",
  SOURCE_OBJECT_IN_USE: "Dữ liệu tệp này vẫn được một tệp hoặc bản ghi dùng, nên không xóa được.",
  SOURCE_OBJECT_BUSY: "Dữ liệu tệp giống hệt đang được xóa. Chờ một lát rồi thử lại.",
  MEDIA_ASSET_IN_USE: "Ảnh còn được sử dụng trong dữ liệu, bản nháp hoặc lịch sử. Gỡ liên kết trước khi xóa.",
  MEDIA_UPLOAD_IN_PROGRESS: "Ảnh đang được tải lên. Chờ hoàn tất rồi thử lại.",
  MEDIA_ASSET_VERSION_CONFLICT: "Ảnh vừa thay đổi. Kiểm tra thông tin mới và xác nhận lại trước khi xóa.",
  MEDIA_DELETION_IN_PROGRESS: "Một yêu cầu khác đang xóa ảnh này. Tiến trình sẽ được cập nhật; hãy chờ rồi thử lại.",
  MEDIA_CACHE_PURGE_NOT_CONFIGURED:
    "Chưa bật cấu hình xóa bản lưu đệm của ảnh. Kiểm tra cấu hình rồi khởi động lại dịch vụ Wiki.",
  MEDIA_CACHE_PURGE_FAILED: "Tệp ảnh đã xóa nhưng chưa dọn xong bản lưu đệm. Chọn Tiếp tục xóa để thử lại.",
  MEDIA_COMPETITION_CHECK_FAILED:
    "Chưa xác minh được liên kết thi đấu. Kiểm tra dịch vụ thi đấu và quyền truy cập rồi thử lại.",
  HERO_IMPORT_CONTEXT_CONFLICT: "Patch không thuộc bộ quy tắc đã chọn. Hãy chọn lại mùa và patch.",
  HERO_IMPORT_SNAPSHOT_EXISTS: "Patch này đã có mốc dữ liệu. Chọn loại nhập “Bổ sung / sửa dữ liệu”.",
  HERO_IMPORT_MISSING_BASELINE: "Chưa có mốc dữ liệu phù hợp. Chọn “Dữ liệu ban đầu” để ghi nhận trạng thái đã biết.",
  HERO_IMPORT_DRAFT_CONFLICT:
    "Tướng đang có bản nháp ở patch hoặc loại nhập khác. Hoàn tất hoặc bỏ bản nháp đó trước khi tiếp tục.",
  HERO_REVISION_VERSION_CONFLICT: "Bản nháp đã được người khác sửa. Hãy tải bản mới trước khi tiếp tục.",
  HERO_PATCH_CHANGE_CONFLICT: "Tướng đã có change set trong variant này. Kiểm tra lịch sử đã ghi trước khi thử lại.",
  HERO_PATCH_CHANGE_LOCKED: "Thay đổi đã ghi của patch đang bị khóa nên không sửa được.",
  HERO_DRAFT_EXISTS: "Tướng đã có bản nháp trong bộ quy tắc này. Hãy mở bản nháp hiện có.",
  HERO_CODE_EXISTS: "Mã tướng đã tồn tại. Hãy mở tướng trong danh mục trên máy chủ.",
  HERO_INVALID_CONTENT: "Nội dung section chưa đầy đủ hoặc không hợp lệ. Kiểm tra các trường và nguồn.",
  HERO_INVALID_MEDIA: "Ảnh chưa sẵn sàng hoặc không đúng loại. Chọn ảnh đã tải lên xong.",
  HERO_GALLERY_ITEM_CONFLICT: "Ảnh đã có trong thư viện của tướng, hoặc vừa được sửa ở nơi khác. Tải lại rồi thử lại.",
  HERO_GALLERY_ITEM_NOT_FOUND: "Ảnh không còn trong thư viện của tướng. Tải lại trang.",
  HERO_REVISION_NOT_EDITABLE: "Phiên bản này không còn là bản nháp có thể sửa.",
  HERO_BADGE_NOT_FOUND: "Không tìm thấy nhãn trang phục. Hãy tải lại danh sách.",
  HERO_BADGE_CONFLICT: "Nhãn trang phục vừa được thay đổi. Hãy tải bản mới trước khi chỉnh tiếp.",
  HERO_BADGE_GROUP_NOT_FOUND: "Nhóm bậc hoặc chủ đề không còn tồn tại. Hãy chọn lại nhóm.",
  HERO_BADGE_GROUP_CONFLICT: "Nhóm vừa được thay đổi hoặc mã nhóm đã tồn tại. Hãy tải lại rồi kiểm tra mã nhóm.",
  PATCH_CONTEXT_UNAVAILABLE: "Vùng chưa có bộ quy tắc và lịch phát hành có hiệu lực.",
  PATCH_CONFLICT: "Dữ liệu patch trùng hoặc dòng thời gian chồng lấn với dữ liệu đã có.",
  PATCH_INVALID: "Thông tin patch chưa hợp lệ. Kiểm tra bộ quy tắc, thứ tự và dòng thời gian của vùng.",
  PATCH_TEST_DAY_IN_USE:
    "Đã có bản cập nhật ra sau bản thử nghiệm này nên chưa bỏ ngày được. Muốn ẩn khỏi Wiki, đổi sang một ngày chưa tới.",
  FORBIDDEN: "Tài khoản chưa có quyền thực hiện thao tác này.",
  VERSION_CONFLICT: "Dữ liệu vừa được người khác thay đổi. Hãy tải lại rồi chỉnh tiếp.",
  NOT_FOUND: "Không tìm thấy dữ liệu.",
  VIDEO_NOT_FOUND: "Video này không còn tồn tại. Hãy tải lại danh sách.",
  VIDEO_SUBJECT_NOT_FOUND: "Mục được gắn video không còn tồn tại.",
  VIDEO_INVALID: "Thông tin video chưa hợp lệ. Kiểm tra liên kết, tiêu đề và mục được gắn.",
  VIDEO_DUPLICATE: "Video này đã được gắn vào mục đó. Muốn dùng lại cùng video, hãy đặt mốc bắt đầu khác.",
  VIDEO_CONFLICT: "Video vừa được thay đổi ở nơi khác. Hãy tải lại rồi thử lại.",
  LIBRARY_VIDEO_NOT_FOUND: "Video này không còn trong thư viện. Tải lại danh sách.",
  LIBRARY_CHANNEL_NOT_FOUND: "Kênh này không còn trong thư viện. Tải lại trang.",
  LIBRARY_CONFLICT: "Video vừa được sửa ở nơi khác. Tải lại rồi sửa tiếp.",
  LIBRARY_INVALID_EDIT: "Thay đổi chưa hợp lệ. Kiểm tra liên kết kênh hoặc tướng đã chọn.",
  LIBRARY_UNAVAILABLE: "Chưa đọc được YouTube hoặc danh sách tướng lúc này. Thử lại sau ít phút.",
  PATCH_NOTE_POST_NOT_FOUND: "Bài này không còn trong danh sách. Tải lại trang.",
  PATCH_NOTE_POST_INVALID: "Thông tin bài chưa hợp lệ. Kiểm tra liên kết và tiêu đề.",
  PATCH_NOTE_POST_DUPLICATE: "Bài này đã có trong danh sách.",
  PATCH_NOTE_POST_CONFLICT: "Bài vừa được đổi ở nơi khác. Tải lại rồi thử lại.",
  PATCH_NOTE_SCHEDULE_INVALID: "Lịch chưa hợp lệ. Chọn một giờ trong ngày, hoặc từ 1 đến 24 giờ.",
  PATCH_NOTE_SCHEDULE_CONFLICT: "Lịch vừa được đổi ở nơi khác. Tải lại rồi sửa tiếp.",
  INVALID_REQUEST: "Dữ liệu gửi lên chưa hợp lệ.",
  ITEM_CATALOG_INVALID: "Danh mục trang bị chưa hợp lệ.",
  PORTRAIT_TARGET_INVALID: "Nơi nhận ảnh chưa hợp lệ.",
  DATA_UNAVAILABLE: "Không đọc được dữ liệu mẫu.",
  BUILD_CAPTURE_EXISTS: "Lần chụp này đã được nhập.",
  BUILD_CAPTURE_NOT_FOUND: "Không còn lần chụp này.",
  BUILD_NOT_FOUND: "Không còn bộ này. Tải lại trang.",
  MACHINE_RUN_EXISTS: "Lần tạo này đã được nhập.",
  MACHINE_RUN_NOT_FOUND: "Không còn lần tạo này.",
  BUILD_HERO_NOT_FOUND: "Không có tướng này.",
  BUILD_VERSION_CONFLICT: "Người khác vừa sửa mục này. Tải lại trang rồi thử lại.",
  BUILD_REVIEW_OPEN: "Còn bộ chờ duyệt, nên chưa xác nhận được cả lần chụp.",
  BUILD_INVALID: "Dữ liệu build chưa hợp lệ.",
  HERO_RANKING_SNAPSHOT_EXISTS: "Bản chụp này đã được nhập.",
  HERO_RANKING_SNAPSHOT_NOT_FOUND: "Không còn bản chụp này.",
  HERO_RANKING_VALUE_NOT_FOUND: "Không còn giá trị này trong bản chụp.",
  HERO_RANKING_VERSION_CONFLICT: "Người khác vừa sửa mục này. Tải lại trang rồi thử lại.",
  HERO_RANKING_REVIEW_OPEN: "Còn giá trị chờ duyệt, nên chưa xác nhận được cả bản chụp.",
  HERO_RANKING_INVALID: "Dữ liệu thống kê chưa hợp lệ.",
  GAME_MODE_NOT_FOUND: "Không còn chế độ này. Tải lại danh sách.",
  GAME_MODE_REVISION_NOT_FOUND: "Không còn phiên bản này. Tải lại trang.",
  GAME_MODE_LINEUP_NOT_FOUND: "Không còn đội hình này. Tải lại danh sách.",
  GAME_MODE_CONFLICT: "Mục này vừa được đổi ở nơi khác. Tải lại trang rồi thử lại.",
  GAME_MODE_CODE_TAKEN: "Mã này đã có chế độ khác dùng.",
  GAME_MODE_INVALID_CONTENT: "Nội dung chưa hợp lệ.",
  GAME_MODE_FORBIDDEN: "Tài khoản chưa có quyền thực hiện thao tác này.",
  TOURNAMENT_IMAGE_READER_UNAVAILABLE: "Dịch vụ đọc ảnh đang tắt hoặc bận. Thử lại sau ít phút.",
  TOURNAMENT_IMAGE_UNREADABLE: "Không đọc được ảnh này. Dùng ảnh PNG, JPEG hoặc WebP dưới 8 MB.",
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const required = error.problem.errors?.filter((item) => item.code === "HERO_PUBLICATION_REQUIRED")
    if (required?.length)
      return `Chưa thể xuất bản. Cần bổ sung: ${required
        .map((item) =>
          item.path === "PROFILE.roles"
            ? "vai trò tướng"
            : item.path
                .replace("SKILLS.skills", "kỹ năng")
                .replace(".translations", " › bản dịch")
                .replace(".description", " › mô tả"),
        )
        .join("; ")}.`
    const base = MESSAGES[error.code] ?? "Thao tác không thành công."
    return error.problem.errors?.length ? `${base} ${error.problem.errors[0].message}` : base
  }
  return error instanceof Error ? error.message : "Đã có lỗi không xác định."
}
