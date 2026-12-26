import { createFileRoute } from "@tanstack/react-router"
import { useCallback } from "react"
import { useRecipeFiling } from "@/domains/library"
import { MealRead, PlanScreen, planSearchSchema } from "@/domains/plan"
import { useFrame } from "@/shell/frame"
import { KeptScreen } from "@/shell/kept"
import { ListDetail } from "@/shell/ListDetail"
import { useBeside } from "@/shell/ReadBeside"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /plan?tab=history&view=grid&filter=&meal=<slotId>[:<dishId>]&read=<slotId>[:<dishId>]&servings=
// &sheet=add-meal&date=&slot=&recipe= (S3). On desktop a meal's recipe reads beside the list
// (`read`, S6's Read pane, and its serves stepper); a phone opens it as its own page and leaves
// `read` unread.
export const Route = createFileRoute("/plan")({
	validateSearch: planSearchSchema,
	component: () => <KeptScreen id="plan" Screen={Plan} search={Route.useSearch()} />,
})

function Plan({ search }: { search: ReturnType<typeof Route.useSearch> }) {
	const navigate = Route.useNavigate()
	const desktop = useFrame() === "desktop"
	const onSearch = useCallback(
		(patch: Record<string, string | undefined>) =>
			void navigate({ search: (prev) => ({ ...prev, ...patch }) as typeof prev }),
		[navigate],
	)
	const go = useCallback((href: string) => void navigate({ href }), [navigate])
	const beside = useBeside()
	// The pane is a desktop place; a phone opens a meal's recipe as its own page.
	const [slotId, dishId] = (desktop && search.read?.split(":")) || []
	const filing = useRecipeFiling()
	const read = slotId ? (
		<MealRead
			key={search.read}
			{...{ slotId, dishId }}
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
