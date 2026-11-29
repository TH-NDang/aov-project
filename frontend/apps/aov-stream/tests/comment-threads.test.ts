import assert from "node:assert/strict"
import { test } from "node:test"
import { commentThreads, replyTarget } from "../src/features/community/model/comment-threads.ts"

const comment = (id: string, parentId: string | null = null) => ({ id, parentId, authorName: `Tên ${id}` })

test("answers stand under the comment they answer, in their order", () => {
  const threads = commentThreads([
    comment("a"),
    comment("b"),
    comment("a1", "a"),
    comment("b1", "b"),
    comment("a2", "a"),
  ])
  assert.deepEqual(
    threads.map(({ comment, replies }) => [comment.id, replies.map((reply) => reply.id)]),
    [
      ["a", ["a1", "a2"]],
      ["b", ["b1"]],
    ],
  )
})

test("an answer whose comment is not in the list stands on its own", () => {
  const threads = commentThreads([comment("a"), comment("x1", "x")])
  assert.deepEqual(
    threads.map(({ comment }) => comment.id),
    ["a", "x1"],
  )
})

test("a reply goes to the thread's first comment and names the one answered", () => {
  assert.deepEqual(replyTarget(comment("a")), { id: "a", name: "Tên a" })
  assert.deepEqual(replyTarget(comment("a1", "a")), { id: "a", name: "Tên a1" })
})
