import { createFileRoute, useRouter } from "@tanstack/react-router"
import { useCallback } from "react"
import { useRecipeFiling } from "@/domains/library"
import { MealRead, PlanScreen, planSearchSchema } from "@/domains/plan"
import { useFrame } from "@/shell/frame"
import { KeptScreen } from "@/shell/kept"
import { ListDetail } from "@/shell/ListDetail"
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
	const router = useRouter()
	const desktop = useFrame() === "desktop"
	const onSearch = useCallback(
		(patch: Record<string, string | undefined>) =>
			void navigate({
				search: (prev) =>
					Object.fromEntries(
						Object.entries({ ...prev, ...patch }).filter(([, value]) => value !== undefined),
					),
			}),
		[navigate],
	)
	const go = useCallback((to: string) => router.history.push(to), [router])
	const closeRead = useCallback(
		() => onSearch({ read: undefined, servings: undefined }),
		[onSearch],
	)
	// The pane is a desktop place; a phone opens a meal's recipe as its own page.
	const [slotId, dishId] = (desktop && search.read?.split(":")) || []
	const filing = useRecipeFiling()
	const read = slotId ? (
		<MealRead
			key={search.read}
			{...{ slotId, dishId }}
			filing={filing}
			layout="pane"
			onClose={closeRead}
			servings={search.servings}
			onServingsChange={(next) => onSearch({ servings: String(next) })}
		/>
	) : undefined
	return (
		<ScreenFrame title="Plan">
			<ListDetail detail={read}>
				<PlanScreen {...{ search, onSearch }} navigate={go} readBeside={desktop} />
			</ListDetail>
		</ScreenFrame>
	)
}
