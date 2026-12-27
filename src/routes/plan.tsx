import { createFileRoute } from "@tanstack/react-router"
import { useCallback } from "react"
import { useRecipeFiling } from "@/domains/library"
import { MealRead, PlanScreen, type PlanSearch, planSearchSchema } from "@/domains/plan"
import { useFrame } from "@/shell/frame"
import { keptRoom } from "@/shell/kept-room"
import { ListDetail } from "@/shell/ListDetail"
import { useBeside } from "@/shell/ReadBeside"
import { ScreenFrame } from "@/shell/ScreenFrame"
import { useStillHere } from "@/shell/still-here"

// /plan?tab=history&view=grid&filter=&meal=<slotId>[:<dishId>]&read=<slotId>[:<dishId>]&of=&servings=
// &sheet=add-meal&date=&slot=&recipe= (S3). On desktop a meal's recipe reads beside the list
// (`read`, S6's Read pane, and its serves stepper); a phone opens it as its own page.
export const Route = createFileRoute("/plan")({
	validateSearch: planSearchSchema,
	component: keptRoom("plan", Plan),
})

function Plan({ search }: { search: PlanSearch }) {
	const navigate = Route.useNavigate()
	const here = useStillHere(Route.id)
	const desktop = useFrame() === "desktop"
	const onSearch = useCallback(
		(patch: Record<string, string | undefined>) =>
			void (here() && navigate({ search: (prev) => ({ ...prev, ...patch }) as typeof prev })),
		[navigate, here],
	)
	const go = useCallback((href: string) => void navigate({ href }), [navigate])
	const beside = useBeside()
	// After a swap the meal's own recipe is read, no longer the one a link named.
	const follow = () =>
		void (here() && navigate({ search: (prev) => ({ ...prev, of: undefined }), replace: true }))
	// The pane is a desktop place; a phone opens a meal's recipe as its own page.
	const [slotId, dishId] = (desktop && search.read?.split(":")) || []
	const filing = useRecipeFiling()
	const read = slotId ? (
		<MealRead
			key={search.read}
			{...{ slotId, dishId }}
			recipe={search.of}
			onRecipeChange={follow}
			filing={filing}
			layout="pane"
			onClose={beside.close}
			servings={search.servings}
			onServingsChange={beside.serve}
		/>
	) : undefined
	return (
		<ListDetail detail={read} at={desktop ? search.read : undefined} onClose={beside.close}>
			<PlanScreen
				{...{ search, onSearch }}
				Frame={ScreenFrame}
				navigate={go}
				onRead={desktop ? beside.open : undefined}
			/>
		</ListDetail>
	)
}
