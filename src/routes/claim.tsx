import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { ClaimScreen, useGo } from "@/domains/session"

// /claim?token= : the owner's one-time claim link for a fresh self-hosted Buna.
const searchText = z.catch(
	z.optional(z.pipe(z.union([z.string(), z.number()]), z.transform(String))),
	undefined,
)

export const Route = createFileRoute("/claim")({
	validateSearch: z.object({ token: searchText }),
	component: ClaimRoute,
})

function ClaimRoute() {
	const { token } = Route.useSearch()
	return <ClaimScreen token={token} go={useGo("/claim")} />
}
