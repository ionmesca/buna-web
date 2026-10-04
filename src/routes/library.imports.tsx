import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { libraryScreens } from "@/domains/library"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /library/imports?review=<job>&sheet=import (S5). The import sheet is a step Back closes.
const search = z.object({
	review: z.string().max(64).optional().catch(undefined),
	sheet: z.enum(["import"]).optional().catch(undefined),
})

export const Route = createFileRoute("/library/imports")({
	validateSearch: search,
	component: Imports,
})

function Imports() {
	const { review, sheet } = Route.useSearch()
	const navigate = Route.useNavigate()
	// As on the Library: leaving an edited review asks first; the screen's own steps pass by.
	const leaveGuard = libraryScreens.useReviewLeaveGuard(Boolean(review))
	return (
		<ScreenFrame
			title="Imports"
			back={{ href: "/library", action: "go_library", label: "Library" }}
		>
			<libraryScreens.Imports
				review={review}
				leaveGuard={leaveGuard}
				onReview={(next) => void navigate({ search: { review: next }, ignoreBlocker: true })}
				sheet={sheet}
				onSheet={(next) => void navigate({ search: { review, sheet: next } })}
			/>
		</ScreenFrame>
	)
}
