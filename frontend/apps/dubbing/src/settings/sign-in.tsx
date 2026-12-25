import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { dubApi } from "@/api/dubbing-api"

/** Shown when the program is open to other machines and wants its password first. */
export function SignIn() {
  const client = useQueryClient()
  const signIn = useMutation({
    mutationFn: dubApi.signIn,
    meta: { silent: true },
    onSuccess: () => client.resetQueries(),
  })
  return (
    <form
      className="mx-auto flex min-h-dvh w-full max-w-72 flex-col justify-center gap-3 pb-24"
      onSubmit={(event) => {
        event.preventDefault()
        signIn.mutate(String(new FormData(event.currentTarget).get("password")))
      }}
    >
      <h1 className="type-section-title">Lồng tiếng</h1>
      <Input
        name="password"
        type="password"
        aria-label="Mật khẩu"
        placeholder="Mật khẩu"
        autoComplete="current-password"
        aria-invalid={signIn.isError}
        autoFocus
        required
      />
      <Button type="submit" disabled={signIn.isPending}>
        Vào
      </Button>
      <p role="alert" className="min-h-5 text-sm text-destructive">
        {signIn.isError && "Mật khẩu chưa đúng."}
      </p>
    </form>
  )
}
