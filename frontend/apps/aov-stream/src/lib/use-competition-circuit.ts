import { useQuery } from "@tanstack/react-query"
import { referenceNamesQuery } from "./reference-api"
import { circuitNamed } from "./season-name"

/**
 * The circuit of a competition known by its name alone, or by its id where it is published here: a line of a career or
 * an honour holds no more than that. Null while the names are read, or where no circuit is known.
 */
export function useCompetitionCircuit(name: string, id?: string | null) {
  const names = useQuery({ ...referenceNamesQuery, enabled: !!name }).data?.items ?? []
  const own = id && names.find((item) => item.kind === "COMPETITION" && item.id === id)?.circuitId
  const circuits = names.filter((item) => item.kind === "CIRCUIT")
  return circuits.find((item) => item.id === own) ?? circuitNamed(name, circuits)
}
