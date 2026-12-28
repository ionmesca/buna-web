import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { sessionScreens, useGo } from "@/domains/session"

// /authorize?client_id=…: an app or agent asks to use this person's Buna (OAuth). The query is the
// app's, kept as it was written; the backend checks it.
export const Route = createFileRoute("/authorize")({
	validateSearch: z.looseObject({}),
	component: AuthorizeRoute,
})

function AuthorizeRoute() {
	return <sessionScreens.ApproveAppScreen search={Route.useSearch()} go={useGo("/authorize")} />
}
