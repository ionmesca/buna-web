import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { JoinScreen, useGo } from "@/domains/session"

// /join?token= : an invite link to a household.
const searchText = z.union([z.string(), z.number()]).transform(String).optional().catch(undefined)

export const Route = createFileRoute("/join")({
	validateSearch: z.object({ token: searchText }),
	component: JoinRoute,
})

function JoinRoute() {
	const { token } = Route.useSearch()
	return <JoinScreen token={token} go={useGo("/join")} />
}
