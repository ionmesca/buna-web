// What a Plan write looks like on screen before the backend answers (pure). Handlers apply these
// to the calendar queries' live answers through Convex optimistic updates, which give the native
// overlay contract (docs/decisions/2026-10-04-s3-optimistic-overlay.md): the server answer stays
// authoritative, a stale answer never undoes a pending write, each write's layer is its own, and a
// refused write takes only its own layer back.
import type { WireSlot } from "./rows"

export type SlotChange =
	| { kind: "status"; action: "accept" | "skip" | "cook" | "uncook"; dishId?: string }
	/** A person says its allergy clash is fine. */
	| { kind: "fine"; dishId?: string }
	| { kind: "swap"; alternativeIndex: number }
	| { kind: "remove"; dishId?: string }
	/** The whole meal goes to another day or meal type (one half of a swap is one move). */
	| { kind: "move"; date: string; mealType: string }

/** The backend's resolveNextSlotStatus. */
function nextStatus(slot: WireSlot, action: "accept" | "skip" | "cook" | "uncook"): string {
	if (action === "accept") return "accepted"
	if (action === "skip") return "skipped"
	if (action === "cook") return "cooked"
	return slot.selectedAlternativeIndex !== undefined ? "swapped" : "accepted"
}

const manyDishes = (slot: WireSlot) => (slot.dishesResolved?.length ?? 0) > 1

function withStatus(
	slot: WireSlot,
	action: "accept" | "skip" | "cook" | "uncook",
	dishId?: string,
) {
	const status = nextStatus(slot, action)
	if (dishId && manyDishes(slot))
		return {
			...slot,
			dishesResolved: slot.dishesResolved?.map((d) =>
				d?.dishId === dishId ? { ...d, status } : d,
			),
		}
	return {
		...slot,
		status,
		...(slot.dishesResolved
			? { dishesResolved: slot.dishesResolved.map((d) => (d ? { ...d, status } : d)) }
			: {}),
	}
}

function withoutClash(slot: WireSlot, dishId?: string): WireSlot {
	if (!manyDishes(slot)) return { ...slot, allergyClashes: undefined }
	return {
		...slot,
		dishesResolved: slot.dishesResolved?.map((d) =>
			d && d.dishId === dishId ? { ...d, allergyClashes: undefined } : d,
		),
	}
}

function withSwap(slot: WireSlot, index: number): WireSlot {
	const alt = slot.alternativesResolved?.[index]
	if (!alt) return slot
	return {
		...slot,
		status: "swapped",
		selectedAlternativeIndex: index,
		allergyClashes: undefined,
		recipe: { _id: alt.recipeId, title: alt.title, imageUrl: alt.imageUrl, times: alt.times },
	}
}

function withoutDish(slot: WireSlot, dishId: string): WireSlot {
	const left = (slot.dishesResolved ?? []).filter((d) => d?.dishId !== dishId)
	const only = left.length === 1 ? left[0] : undefined
	if (!only) return { ...slot, dishesResolved: left }
	// One dish left: it reads as an ordinary meal again, as the backend will project it.
	const { dishesResolved: _many, ...rest } = slot
	return {
		...rest,
		title: only.title,
		recipe: only.recipe,
		allergyClashes: only.allergyClashes,
		status: only.status ?? slot.status,
		dishes: [{ dishId: only.dishId }],
	}
}

/** The slot after a change, or null when the change removes it. */
export function slotAfter(slot: WireSlot, change: SlotChange): WireSlot | null {
	if (change.kind === "status") return withStatus(slot, change.action, change.dishId)
	if (change.kind === "fine") return withoutClash(slot, change.dishId)
	if (change.kind === "swap") return withSwap(slot, change.alternativeIndex)
	if (change.kind === "move") return { ...slot, date: change.date, mealType: change.mealType }
	if (change.dishId && manyDishes(slot)) return withoutDish(slot, change.dishId)
	return null
}

function patchSlots(slots: WireSlot[], slotId: string, change: SlotChange): WireSlot[] {
	return slots.flatMap((slot) => {
		if (slot._id !== slotId) return [slot]
		const next = slotAfter(slot, change)
		return next ? [next] : []
	})
}

/** `mealSlots:listUpcomingCalendar`'s answer with one slot changed. */
export function patchCalendar<T extends { slots: WireSlot[] }>(
	value: T,
	slotId: string,
	change: SlotChange,
): T {
	return { ...value, slots: patchSlots(value.slots, slotId, change) }
}

/** `mealSlots:listCalendarHistory`'s answer with one slot changed. */
export function patchHistory<T extends { days: Array<{ date: string; slots: WireSlot[] }> }>(
	value: T,
	slotId: string,
	change: SlotChange,
): T {
	return {
		...value,
		days: value.days.map((day) => ({ ...day, slots: patchSlots(day.slots, slotId, change) })),
	}
}
