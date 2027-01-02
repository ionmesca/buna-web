// Shared by the member writes: the live member list's optimistic edits and the member's name for
// the answer's summary.
import type { ActionContext } from "@/actions"
import { api, type Id, type OptimisticLocalStore } from "@/backend"
import { membersSchema } from "@/backend/schemas/household-people"

type Row = { userId?: unknown; role?: unknown }

export function editMembers(
	store: OptimisticLocalStore,
	householdId: string,
	edit: (rows: Row[]) => Row[],
) {
	const ref = api.householdMembers.listHouseholdMembers
	for (const { args, value } of store.getAllQueries(ref)) {
		if (args.householdId !== householdId || !Array.isArray(value)) continue
		store.setQuery(ref, args, edit(value as Row[]))
	}
}

export async function memberDisplayName(
	ctx: ActionContext,
	householdId: string,
	userId: string,
): Promise<string | null> {
	const rows = membersSchema.safeParse(
		await ctx.backend.query(api.householdMembers.listHouseholdMembers, { householdId }),
	)
	return rows.success ? (rows.data.find((row) => row.userId === userId)?.displayName ?? null) : null
}

export const asUserId = (id: string) => id as Id<"users">
