import { useState } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router"
import { QueryCache, QueryClient, QueryClientProvider, MutationCache, useQuery } from "@tanstack/react-query"
import { Toaster } from "@aov/ui/components/sonner"
import { TooltipProvider } from "@aov/ui/components/tooltip"
import { dubApi, dubKeys } from "@/api/dubbing-api"
import { EditorPage } from "@/editor/editor-page"
import { HomePage } from "@/home/home-page"
import { ApiError } from "@/lib/api"
import { useIsDark } from "@/lib/theme"
import { showFailure } from "@/lib/show-failure"
import { SignIn } from "@/settings/sign-in"

const wantsSignIn = (error: Error | null) => error instanceof ApiError && error.code === "SIGN_IN"

/** A session that ran out brings the sign-in page back, whatever was being asked for. */
function onFailure(error: Error, client: QueryClient) {
  // The state asked again because it failed would go on asking for ever.
  if (wantsSignIn(error) && !wantsSignIn(client.getQueryState(dubKeys.state)?.error as Error | null)) {
    void client.invalidateQueries({ queryKey: dubKeys.state })
  }
}

function createClient() {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: (error) => onFailure(error, client) }),
    mutationCache: new MutationCache({
      onError(error, _variables, _context, mutation) {
        onFailure(error, client)
        if (error.name !== "AbortError" && !mutation.meta?.silent) showFailure(error)
      },
    }),
    defaultOptions: { queries: { retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status) } },
  })
  return client
}

export function App() {
  const [client] = useState(createClient)
  const dark = useIsDark()
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider delayDuration={350}>
        <Gate />
      </TooltipProvider>
      <Toaster theme={dark ? "dark" : "light"} position="bottom-center" />
    </QueryClientProvider>
  )
}

function Gate() {
  const state = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  if (wantsSignIn(state.error)) return <SignIn />
  if (state.isPending) return null
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/video/:id" element={<EditorPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
