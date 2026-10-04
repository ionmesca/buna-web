// The backend's revision of one calendar slot: the token `mealSlots:clearCalendarRange` checks in
// `calendarPreconditions` before it removes anything, so a removal applies only to the meal as it
// was read. There is no public read that returns it; the backend computes it from the slot's own
// stored fields, which the calendar reads return verbatim, and so does this. It mirrors
// buna-agent `convex/agent/calendarRevision.ts`; tests/contract/plan.contract.ts proves the two
// agree on the local backend, and a mismatch only ever refuses a removal, never widens one.

const SLOT_FIELDS = [
	"householdId",
	"stableKey",
	"date",
	"role",
	"mealType",
	"status",
	"recipeId",
	"title",
	"alternatives",
	"dishes",
	"selectedAlternativeIndex",
	"contentOrigin",
	"safetyReviewedRecipeUpdatedAt",
	"safetyReviewedDocVersion",
	"decidedBy",
	"decidedAt",
	"cookedAt",
	"nutritionSnapshot",
	"notes",
	"attendees",
	"contextTag",
	"contextReason",
	"staleAt",
	"metadata",
	"deletedAt",
] as const

function canonical(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(canonical)
	if (value && typeof value === "object")
		return Object.fromEntries(
			Object.entries(value as Record<string, unknown>)
				.filter(([, nested]) => nested !== undefined)
				.sort(([left], [right]) => left.localeCompare(right))
				.map(([key, nested]) => [key, canonical(nested)]),
		)
	return value
}

/** The slot's revision, from a calendar read's raw slot (joined summaries are ignored). */
export function calendarSlotRevision(row: Record<string, unknown>): string {
	const slot = Object.fromEntries(
		SLOT_FIELDS.flatMap((key) => (row[key] === undefined ? [] : [[key, canonical(row[key])]])),
	)
	return JSON.stringify(slot)
}
