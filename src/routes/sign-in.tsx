import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { sessionScreens, useGo } from "@/domains/session"

// /sign-in?next= : where to go once signed in. The screen follows only a path on this app.
// ?switchAccount=1 : they just left an account, so Google asks which one.
// ?password=1 : hosted, the password form in place of the code (the App Review account).
const searchText = z.catch(
	z.optional(z.pipe(z.union([z.string(), z.number()]), z.transform(String))),
	undefined,
)

export const Route = createFileRoute("/sign-in")({
	validateSearch: z.object({
		next: searchText,
		authError: searchText,
		password: searchText,
		switchAccount: searchText,
	}),
	component: SignInRoute,
})

function SignInRoute() {
	const { next, authError, password, switchAccount } = Route.useSearch()
	return (
		<sessionScreens.SignInScreen
			next={next}
			authError={authError === "1"}
			withPassword={password === "1"}
			switchAccount={switchAccount === "1"}
			go={useGo("/sign-in")}
		/>
	)
}
