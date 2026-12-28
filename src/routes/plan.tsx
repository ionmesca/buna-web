import { createFileRoute } from "@tanstack/react-router"
import { useCallback } from "react"
import { useRecipeFiling } from "@/domains/library"
import { MealRead, PlanScreen, type PlanSearch, planSearchSchema } from "@/domains/plan"
import { FreshList, ToBuy } from "@/domains/shopping"
import { useFrame } from "@/shell/frame"
import { keptRoom } from "@/shell/kept-room"
import { ListDetail } from "@/shell/ListDetail"
import { useBeside } from "@/shell/ReadBeside"
import { useRest } from "@/shell/Rest"
import { ScreenFrame } from "@/shell/ScreenFrame"
import { useStillHere } from "@/shell/still-here"

// /plan. On the desktop a meal's recipe reads beside the list (`read`); a phone opens it as its own page.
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
	const Beside = useRest()
	// After a swap the meal's own recipe is read, no longer the one a link named.
	const follow = () =>
		void (here() && navigate({ search: (prev) => ({ ...prev, of: undefined }), replace: true }))
	const [slotId, dishId] = (desktop && search.read?.split(":")) || []
	const filing = useRecipeFiling()
	const read = slotId ? (
		<MealRead
			key={search.read}
			{...{ slotId, dishId, filing }}
			recipe={search.of}
			onRecipeChange={follow}
			layout="pane"
			onClose={beside.close}
			servings={search.servings}
			onServingsChange={beside.serve}
		/>
	) : undefined
	return (
		<ListDetail detail={read} at={desktop ? search.read : undefined} onClose={beside.close}>
			<PlanScreen
				{...{ search, onSearch, ToBuy, FreshList, Beside }}
				Frame={ScreenFrame}
				navigate={go}
				onRead={desktop ? beside.open : undefined}
				onReadClose={beside.close}
			/>
		</ListDetail>
	)
}
