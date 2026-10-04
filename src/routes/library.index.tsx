import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { LibraryScreen } from "@/domains/library"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /library?view=list&q=&sheet=import|collection&review=<job> (S5). Defaults are stripped.
const search = z.object({
	view: z.enum(["grid", "list"]).optional().catch(undefined),
	q: z.string().max(200).optional().catch(undefined),
	sheet: z.enum(["import", "collection"]).optional().catch(undefined),
	review: z.string().max(64).optional().catch(undefined),
})

export const Route = createFileRoute("/library/")({
	validateSearch: search,
	component: Library,
})

function Library() {
	const current = Route.useSearch()
	const navigate = Route.useNavigate()
	return (
		<ScreenFrame title="Library">
			<LibraryScreen
				search={current}
				// Typing a search replaces the entry; opening a sheet is a step Back can undo.
				onSearch={(next) => void navigate({ search: next, replace: next.q !== current.q })}
			/>
		</ScreenFrame>
	)
}
