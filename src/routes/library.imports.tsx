import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { libraryScreens } from "@/domains/library"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /library/imports?review=<job> (S5).
const search = z.object({ review: z.string().max(64).optional().catch(undefined) })

export const Route = createFileRoute("/library/imports")({
	validateSearch: search,
	component: Imports,
})

function Imports() {
	const { review } = Route.useSearch()
	const navigate = Route.useNavigate()
	return (
		<ScreenFrame
			title="Imports"
			back={{ href: "/library", action: "go_library", label: "Library" }}
		>
			<libraryScreens.Imports
				review={review}
				onReview={(next) => void navigate({ search: { review: next } })}
			/>
		</ScreenFrame>
	)
}
