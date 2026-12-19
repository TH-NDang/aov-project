/** The feed of the posts about one subject (`kind:id`), where "More posts about" leads. */
export const postsAboutPath = (key: string) => `/?${new URLSearchParams({ about: key })}`
