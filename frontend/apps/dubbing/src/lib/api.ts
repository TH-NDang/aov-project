/** A call the program refused, with the code the screen explains it by. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code)
  }
}

async function answered<T>(response: Response): Promise<T> {
  if (response.ok) return (await response.json()) as T
  const body = (await response.json().catch(() => ({}))) as { code?: string }
  throw new ApiError(body.code ?? (response.status >= 500 ? "OFFLINE" : "FAILED"), response.status)
}

// The program asks for this header on every change, so a page of another site cannot make one.
const OURS = { "X-Dub": "screen" }

export async function call<T>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers: { ...OURS, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError("OFFLINE", 0)
  }
  return answered<T>(response)
}

/** Sends a file as it is, telling how much of it has gone. `fetch` cannot tell that yet. */
export function send<T>(path: string, file: File, progress: (share: number) => void, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open("POST", path)
    for (const [name, value] of Object.entries(OURS)) request.setRequestHeader(name, value)
    request.upload.onprogress = (event) => progress(event.total ? event.loaded / event.total : 0)
    request.onload = () => {
      answered<T>(new Response(request.responseText, { status: request.status })).then(resolve, reject)
    }
    request.onerror = () => reject(new ApiError("OFFLINE", 0))
    request.onabort = () => reject(new DOMException("stopped", "AbortError"))
    signal.addEventListener("abort", () => request.abort())
    request.send(file)
  })
}
