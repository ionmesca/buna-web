import { createFileRoute } from "@tanstack/react-router"
import {
	parseShoppingSearch,
	patchShoppingSearch,
	ShoppingScreen,
	type ShoppingSearch,
} from "@/domains/shopping"
import { useFrame } from "@/shell/frame"
import { keptRoom } from "@/shell/kept-room"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /shopping?tab=groceries|pantry&group=aisle|recipe (+ ?sheet=add-item|add-pantry from the "+" tiles).
export const Route = createFileRoute("/shopping/")({
	validateSearch: (search: Record<string, unknown>): ShoppingSearch => parseShoppingSearch(search),
	component: keptRoom("shopping", Shopping),
})

function Shopping({ search }: { search: ShoppingSearch }) {
	const navigate = Route.useNavigate()
	const frame = useFrame()
	return (
		<ShoppingScreen
			search={search}
			onSearch={(patch) =>
				void navigate({
					search: (current) => patchShoppingSearch(current, patch),
					replace: true,
				})
			}
			frame={frame}
			Frame={ScreenFrame}
		/>
	)
}
