import { toast } from "sonner"
import { failure } from "@/model/words"
import { ApiError } from "./api"

export const showFailure = (error: Error) => toast.error(failure(error instanceof ApiError ? error.code : ""))
