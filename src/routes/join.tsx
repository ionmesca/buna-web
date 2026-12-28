import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { sessionScreens, useGo } from "@/domains/session"

// /join?token= : an invite link to a household.
const searchText = z.catch(
	z.optional(z.pipe(z.union([z.string(), z.number()]), z.transform(String))),
	undefined,
)

export const Route = createFileRoute("/join")({
	validateSearch: z.object({ token: searchText }),
	component: JoinRoute,
})

function JoinRoute() {
	const { token } = Route.useSearch()
	return <sessionScreens.JoinScreen token={token} go={useGo("/join")} />
}
