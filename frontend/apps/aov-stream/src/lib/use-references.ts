import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { postSubjectKey, readPostSubjects, type ReferenceName } from "@aov/community-contracts"
import { parseRichText, type EntityReference } from "@aov/ui/lib/entity-rich-text"
import { publicSiteUrl } from "@aov/ui/lib/public-site-url"
import { runningTextReferences, type RunningTextReferences } from "@aov/ui/lib/running-text"
import type { WikiMode } from "@aov/ui/lib/running-text-names"
import type { WikiSlugLookup } from "@aov/ui/lib/wiki-routes"
import { useStreamLocale } from "../components/stream-locale"
import {
  referenceNamesQuery,
  referencePeopleQuery,
  wikiCatalogQuery,
  wikiModesQuery,
  wikiSlugsQuery,
} from "./reference-api"
import { mayNamePeople } from "./reference-model"

type Source = {
  names: ReferenceName[]
  people?: ReferenceName[]
  catalog: EntityReference[]
  modes: WikiMode[]
  locale: string
  wikiLookup: WikiSlugLookup | undefined
}

const none: never[] = []

const build = ({ names, people = none, ...source }: Source) =>
  runningTextReferences({
    ...source,
    names: people.length ? [...names, ...people] : names,
    streamUrl: new URL(import.meta.env.BASE_URL, window.location.origin).href,
    wikiUrl: publicSiteUrl(import.meta.env.VITE_WIKI_URL, 5173, window.location.origin),
  })

// Every text of a page reads the same answers, so the index is built once for all of them: with and without people.
const built: { source: Source; references: RunningTextReferences }[] = []

function references(source: Source) {
  const known = built.find((entry) =>
    (Object.keys(source) as (keyof Source)[]).every((key) => entry.source[key] === source[key]),
  )
  if (known) return known.references
  const made = { source, references: build(source) }
  built.unshift(made)
  built.length = Math.min(built.length, 3)
  return made.references
}

/**
 * What a text can name, once it is known; until then the text reads as plain words. Names of people are three quarters
 * of all names, so they are only read for a text that may hold one.
 */
export function useReferences(text: string, about: readonly string[] = none): RunningTextReferences | undefined {
  const { languageTag } = useStreamLocale()
  const enabled = !!text.trim()
  const names = useQuery({ ...referenceNamesQuery, enabled })
  const catalog = useQuery({ ...wikiCatalogQuery(languageTag), enabled })
  const modes = useQuery({ ...wikiModesQuery(languageTag), enabled })
  const slugs = useQuery({ ...wikiSlugsQuery, enabled })
  const source = useMemo<Source | undefined>(() => {
    // The text waits for its own site's names; the Wiki's join them when they come.
    if (!names.data) return undefined
    return {
      names: names.data.items,
      people: undefined,
      catalog: catalog.data ?? none,
      modes: modes.data ?? none,
      locale: languageTag,
      wikiLookup: slugs.data,
    }
  }, [names.data, catalog.data, modes.data, languageTag, slugs.data])
  const core = useMemo(() => source && references(source), [source])
  const wantsPeople = useMemo(() => {
    if (!core) return false
    const nodes = parseRichText(text, core.index, { markup: "references" })
    const rest = nodes.map((node) => (node.type === "text" ? node.text : " ")).join("")
    const namesTeam = nodes.some((node) => node.type === "reference" && node.entity.kind === "team")
    return mayNamePeople(text, rest, namesTeam, about)
  }, [core, text, about])
  const people = useQuery({ ...referencePeopleQuery, enabled: wantsPeople })

  return useMemo(
    () => (source && wantsPeople && people.data ? references({ ...source, people: people.data.items }) : core),
    [source, core, wantsPeople, people.data],
  )
}

/**
 * Every name a text could stand for, the players' and the staff's too when `people` asks: the subjects a writer can
 * give a post, and the names of those a post has. Undefined until the lists are read.
 */
export function useReferenceSet(people: boolean, enabled = true): RunningTextReferences | undefined {
  const { languageTag } = useStreamLocale()
  const names = useQuery({ ...referenceNamesQuery, enabled })
  const catalog = useQuery({ ...wikiCatalogQuery(languageTag), enabled })
  const modes = useQuery({ ...wikiModesQuery(languageTag), enabled })
  const slugs = useQuery({ ...wikiSlugsQuery, enabled })
  const persons = useQuery({ ...referencePeopleQuery, enabled: enabled && people })
  return useMemo(() => {
    if (!names.data || (people && !persons.data)) return undefined
    return references({
      names: names.data.items,
      people: people ? persons.data?.items : undefined,
      catalog: catalog.data ?? none,
      modes: modes.data ?? none,
      locale: languageTag,
      wikiLookup: slugs.data,
    })
  }, [names.data, people, persons.data, catalog.data, modes.data, languageTag, slugs.data])
}

const keyed = new WeakMap<RunningTextReferences, Map<string, EntityReference>>()

/** The entry of each `kind:id` in a set of names, found without walking the whole list again. */
export function referenceOfKey(set: RunningTextReferences, key: string) {
  let map = keyed.get(set)
  if (!map) {
    map = new Map(set.entities.map((entity) => [`${entity.kind}:${entity.id}`, entity]))
    keyed.set(set, map)
  }
  return map.get(key)
}

/**
 * The subjects a post names, as the names this app knows, in the post's order. One it cannot name, such as a team taken
 * off the site, is left out; so are all of them until the names are read.
 */
export function useSubjectReferences(keys: readonly string[] | undefined): EntityReference[] {
  const joined = (keys ?? none).join(" ")
  const subjects = useMemo(() => readPostSubjects(joined ? joined.split(" ") : none), [joined])
  const people = subjects.some((subject) => subject.kind === "player" || subject.kind === "person")
  const set = useReferenceSet(people, subjects.length > 0)
  return useMemo(
    () => (set ? subjects.flatMap((subject) => referenceOfKey(set, postSubjectKey(subject)) ?? []) : (none as never[])),
    [set, subjects],
  )
}
