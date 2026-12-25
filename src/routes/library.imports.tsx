import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { libraryScreens } from "@/domains/library"
import { ScreenFrame } from "@/shell/ScreenFrame"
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
	// As on the Library: leaving an edited form asks first; the screen's own steps pass by.
	const leaveGuard = libraryScreens.useReviewLeaveGuard(Boolean(review ?? sheet))
	return (
		<libraryScreens.Imports
			Frame={ScreenFrame}
			review={review}
			leaveGuard={leaveGuard}
			onReview={(next) => void navigate({ search: { review: next }, ignoreBlocker: true })}
			sheet={sheet}
			onSheet={(next) => void navigate({ search: { review, sheet: next }, ignoreBlocker: true })}
		/>
	)
}
