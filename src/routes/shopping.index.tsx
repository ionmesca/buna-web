import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import {
	parseShoppingSearch,
	patchShoppingSearch,
	ShoppingScreen,
	type ShoppingSearch,
} from "@/domains/shopping"
import { useFrame } from "@/shell/frame"
import { keptRoom } from "@/shell/kept-room"
import { ReadBeside, useBeside } from "@/shell/ReadBeside"
import { useRest } from "@/shell/Rest"
import { readBesideSearch } from "@/shell/read-beside-search"
import { ScreenFrame } from "@/shell/ScreenFrame"
import { useStillHere } from "@/shell/still-here"

const besideSearch = z.object(readBesideSearch)
type Search = ShoppingSearch & z.output<typeof besideSearch>

// /shopping?tab=groceries|pantry&group=aisle|recipe (+ ?sheet=add-item|add-pantry from the "+" tiles). On the
// desktop a dish the list is for reads beside it (`read`); a phone opens it as its own page.
export const Route = createFileRoute("/shopping/")({
	validateSearch: (search: Record<string, unknown>): Search => ({
		...parseShoppingSearch(search),
		...besideSearch.parse(search),
	}),
	component: keptRoom("shopping", Shopping),
})

function Shopping({ search }: { search: Search }) {
	const navigate = Route.useNavigate()
	const here = useStillHere(Route.id)
	const frame = useFrame()
	const Beside = useRest()
	const { close } = useBeside()
	return (
		<ReadBeside read={search.read} servings={search.servings}>
			{(beside) => (
				<ShoppingScreen
					search={search}
					onSearch={(patch) =>
						here() &&
						void navigate({
							search: (current) => patchShoppingSearch(current, patch),
							replace: true,
						})
					}
					frame={frame}
					Frame={ScreenFrame}
					Beside={Beside}
					onReadClose={beside?.reading ? close : undefined}
				/>
			)}
		</ReadBeside>
	)
}
