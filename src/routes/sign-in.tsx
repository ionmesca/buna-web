import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { SignInScreen, useGo } from "@/domains/session"

// /sign-in?next= : where to go once signed in. The screen follows only a path on this app.
const searchText = z.union([z.string(), z.number()]).transform(String).optional().catch(undefined)

export const Route = createFileRoute("/sign-in")({
	validateSearch: z.object({ next: searchText }),
	component: SignInRoute,
})

function SignInRoute() {
	const { next } = Route.useSearch()
	return <SignInScreen next={next} go={useGo("/sign-in")} />
}
