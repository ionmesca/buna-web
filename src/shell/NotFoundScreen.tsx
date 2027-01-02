// An address that leads nowhere: what happened, and the way back into the app. Loads only when one
// is opened, outside the first load. One shrinkable column, and the picture narrows to fit the
// screen on the smallest phones, so the page never scrolls sideways.
import { EmptyState } from "@/design-system/components/EmptyState"
import { buttonVariants } from "@/design-system/primitives/button"
import { NavLink } from "./NavLink"

export function NotFoundScreen() {
	return (
		<main className="grid min-h-dvh grid-cols-1 place-content-center p-xl">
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
				className="px-0 pt-0"
			/>
		</main>
	)
}
