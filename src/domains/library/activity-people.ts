// The faces beside Activity's lines: the household's members with their pictures, and which one reads it.
import { useMemo } from "react"
import { api, querySpec, useBackendQuery } from "@/backend"
import { membersSchema } from "@/backend/schemas/household-people"
import { currentUserSchema } from "@/backend/schemas/settings"
import { useHousehold } from "@/domains/household"

const meSpec = querySpec(api.users.getCurrentUser, {}, (raw) => currentUserSchema.parse(raw))
const membersSpec = (householdId: string) =>
	querySpec(api.householdMembers.listHouseholdMembers, { householdId }, (raw) =>
		membersSchema.parse(raw),
	)

export interface ActivityPeople {
	/** Undefined until it is known. */
	me?: string
	photoOf(userId: string | undefined): string | null
}

export function useActivityPeople(): ActivityPeople {
	const household = useHousehold()
	const id = household.status === "ready" ? household.data?.id : undefined
	const members = useBackendQuery(id ? membersSpec(id) : "skip")
	const user = useBackendQuery(meSpec)
	const rows = members.status === "ready" ? members.data : undefined
	const me = user.status === "ready" ? user.data?.id : undefined
	return useMemo(() => {
		const photos = new Map(rows?.map((row) => [row.userId, row.image ?? null]))
		return { me, photoOf: (userId) => (userId ? (photos.get(userId) ?? null) : null) }
	}, [rows, me])
}
