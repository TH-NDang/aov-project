import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query"
import type { CollectionItem, CollectionItemKindPath, PageSlice } from "@aov/community-contracts"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { ApiError } from "../../../lib/api-client"
import { communityApi } from "../../../lib/community-api"
import { communityKeys, refreshCollections } from "../../../lib/community-keys"
import { useCommunitySession } from "../../../lib/stream-auth"
import { movedItem } from "../model/collection-model"

export const goneCollection = (error: Error) => error instanceof ApiError && error.status === 404

export function useCollection(id: string) {
  const session = useCommunitySession()
  const signedIn = session.status === "authenticated"
  return useQuery({
    queryKey: communityKeys.collection(id, signedIn ? session.revision : 0),
    queryFn: () => communityApi.collection(id, signedIn),
    retry: (count, error) => !goneCollection(error) && count < 2,
  })
}

/** What a collection holds, in its owner's order; `kind` keeps one kind. */
export function useCollectionItems(id: string, kind: CollectionItemKindPath | undefined) {
  const session = useCommunitySession()
  const signedIn = session.status === "authenticated"
  return useInfiniteQuery({
    queryKey: communityKeys.collectionItems(id, kind, signedIn ? session.revision : 0),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.collectionItems(id, kind, pageParam, signedIn),
    getNextPageParam: nextPageOf,
  })
}

type Slices = InfiniteData<PageSlice<CollectionItem>>

/** Moving and taking out items: the grid changes at once, then is read again. */
export function useArrangeCollection(id: string) {
  const client = useQueryClient()
  const queryKey = communityKeys.collectionItemAll(id)
  const show = async (change: (pages: PageSlice<CollectionItem>[]) => PageSlice<CollectionItem>[]) => {
    await client.cancelQueries({ queryKey })
    client.setQueriesData<Slices>({ queryKey }, (lists) => lists && { ...lists, pages: change(lists.pages) })
  }
  const move = useMutation({
    mutationFn: ({ item, before }: { item: string; before: string | null }) =>
      communityApi.moveCollectionItem(id, item, before),
    onMutate: ({ item, before }) => show((pages) => movedItem(pages, item, before)),
    onSettled: () => refreshCollections(client),
  })
  const takeOut = useMutation({
    mutationFn: (item: string) => communityApi.removeCollectionItem(id, item),
    onMutate: (item) =>
      show((pages) => pages.map((page) => ({ ...page, items: page.items.filter((entry) => entry.id !== item) }))),
    onSettled: () => refreshCollections(client),
  })
  return { move, takeOut }
}
