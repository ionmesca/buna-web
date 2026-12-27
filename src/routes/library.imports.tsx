import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { libraryScreens } from "@/domains/library"
import { ScreenFrame } from "@/shell/ScreenFrame"
import { useStillHere } from "@/shell/still-here"
import { WithAssistant } from "@/shell/WithAssistant"

// /library/imports?review=<job>&sheet=import (S5). The import sheet is a step Back closes.
const search = z.object({
	review: z.catch(z.optional(z.string().check(z.maxLength(64))), undefined),
	sheet: z.catch(z.optional(z.enum(["import"])), undefined),
})

export const Route = createFileRoute("/library/imports")({
	validateSearch: search,
	// Imports need the assistant: without it the address leads to the Library.
	component: () => (
		<WithAssistant otherwise="/library">
			<Imports />
		</WithAssistant>
	),
})

function Imports() {
	const { review, sheet } = Route.useSearch()
	const navigate = Route.useNavigate()
	const here = useStillHere(Route.id)
	// As on the Library: leaving an edited form asks first; the screen's own steps pass by.
	const leaveGuard = libraryScreens.useReviewLeaveGuard(Boolean(review ?? sheet))
	const step = (search: { review?: string; sheet?: "import" }) =>
		here() && navigate({ search, ignoreBlocker: true })
	return (
		<libraryScreens.Imports
			Frame={ScreenFrame}
			review={review}
			leaveGuard={leaveGuard}
			onReview={(next) => void step({ review: next })}
			sheet={sheet}
			onSheet={(next) => void step({ review, sheet: next })}
		/>
	)
}
