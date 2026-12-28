import { useHousehold } from "@/domains/household"

/** The household's name, or the app's while nobody knows it yet. */
export function useHouseholdName(): string {
	const household = useHousehold()
	return (household.status === "ready" && household.data?.name) || "Buna"
}
