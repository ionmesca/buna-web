// The household document as the person will see it once a preference write lands: every live copy
// of `households:getHousehold` takes the new values until the backend answers (Convex semantics).
import { api, type OptimisticLocalStore } from "@/backend"

type Patch = {
	name?: string
	defaultServings?: number
	measurementSystem?: "metric" | "us"
	schedule?: { weeknightMaxMinutes?: number; weekendMaxMinutes?: number }
}

const defined = <T extends object>(value: T) =>
	Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>

export function showHouseholdPatch(store: OptimisticLocalStore, patch: Patch) {
	const ref = api.households.getHousehold
	for (const { args, value } of store.getAllQueries(ref)) {
		if (!value) continue
		const { schedule, ...rest } = patch
		store.setQuery(ref, args, {
			...value,
			...defined(rest),
			schedule: schedule ? { ...value.schedule, ...defined(schedule) } : value.schedule,
		})
	}
}
