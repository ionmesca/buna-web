// Fake `mealSlots:acceptAllergyClash`, shaped like the backend: a person's yes covers the clashes they were
// shown on the dish as they read it, and undo_run takes it back. Which dish clashes is seeded.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext } from "../live-queries"
import { conflict, receipt, versionOf } from "./plan-answers"
import { change, type Dish, dishesOf, requireSlot, runIdFor } from "./plan-writes"

type Clash = NonNullable<Dish["allergyClashes"]>[number]

/** Cooked or skipped, a dish has none to show. */
export function openClashes(slot: FakeDoc, dish: Dish | undefined): Clash[] | undefined {
	const status = dish?.status ?? slot.status
	if (status === "cooked" || status === "skipped") return undefined
	return dish?.allergyClashes?.length ? dish.allergyClashes : undefined
}

const keyOf = (clash: Clash) =>
	[clash.person ?? "", clash.allergy, clash.ingredient].join(String.fromCharCode(10))

export function acceptAllergyClash(
	ctx: FakeContext,
	args: {
		slotId: string
		dishId?: string
		clashes: Clash[]
		expectedVersion: number
		changeRunId?: string
	},
) {
	const slot = requireSlot(ctx, args.slotId)
	if (args.expectedVersion !== versionOf(slot)) return conflict(slot)
	const dishes = dishesOf(slot)
	if (dishes.length > 1 && args.dishId === undefined)
		throw fakeDomainError("dish_required", "Say which dish this is for.")
	const dish = dishes.find((d) => args.dishId === undefined || d.dishId === args.dishId)
	const shown = new Set(args.clashes.map(keyOf))
	const left = (openClashes(slot, dish) ?? []).filter((clash) => !shown.has(keyOf(clash)))
	if (left.length === (dish?.allergyClashes?.length ?? 0)) return { success: true }
	const runId = runIdFor(args.changeRunId)
	change(ctx, runId, slot, {
		dishes: dishes.map((d) => (d === dish ? { ...d, allergyClashes: left } : d)),
	})
	return { success: true, receipt: receipt(runId) }
}
