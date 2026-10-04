// Applies a Plan change to every live copy of the calendar reads (the upcoming window and History),
// as a Convex optimistic update: shown at once, dropped when the backend's own answer arrives.
import { api, type OptimisticLocalStore } from "@/backend"
import { patchCalendar, patchHistory, type SlotChange } from "../optimistic"
import type { WireSlot } from "../rows"

type Upcoming = { slots: WireSlot[] }
type History = { days: Array<{ date: string; slots: WireSlot[] }> }

export function showOnCalendar(store: OptimisticLocalStore, slotId: string, change: SlotChange) {
	const upcoming = api.mealSlots.listUpcomingCalendar
	for (const { args, value } of store.getAllQueries(upcoming)) {
		if (!value) continue
		const next = patchCalendar(value as unknown as Upcoming, slotId, change)
		store.setQuery(upcoming, args, next as unknown as typeof value)
	}
	const history = api.mealSlots.listCalendarHistory
	for (const { args, value } of store.getAllQueries(history)) {
		if (!value) continue
		const next = patchHistory(value as unknown as History, slotId, change)
		store.setQuery(history, args, next as unknown as typeof value)
	}
}
