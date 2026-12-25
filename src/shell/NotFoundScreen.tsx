// An address that leads nowhere: what happened, and the way back into the app. Loads only when one
// is opened, outside the first load.
import { EmptyState } from "@/design-system/components/EmptyState"
import { buttonVariants } from "@/design-system/primitives/button"
import { NavLink } from "./NavLink"

export function NotFoundScreen() {
	return (
		<main className="grid min-h-dvh place-content-center p-xl">
			<EmptyState
				art="gingerbread"
				heading
				title="Nothing here"
				message="This page doesn't exist."
				action={
					<NavLink
						href="/plan"
						action="go_plan"
						className={buttonVariants({ variant: "ordinary" })}
					>
						Go to Plan
					</NavLink>
				}
				className="pt-0"
			/>
		</main>
	)
}
