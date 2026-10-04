import { createFileRoute, useRouter } from "@tanstack/react-router"
import { useCallback } from "react"
import { useRunAction } from "@/actions"
import { MealRead, PlanScreen, planSearchSchema } from "@/domains/plan"
import { useFrame } from "@/shell/frame"
import { ListDetail } from "@/shell/ListDetail"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /plan?tab=history&view=grid&filter=&meal=<slotId>[:<dishId>]&read=<slotId>[:<dishId>]
// &sheet=add-meal&date=&slot= (S3). On desktop a meal's recipe reads beside the list (`read`, S6's
// Read pane); on a phone it opens its own page.
export const Route = createFileRoute("/plan")({
	validateSearch: planSearchSchema,
	component: PlanRoute,
})

function PlanRoute() {
	const search = Route.useSearch()
	const navigate = Route.useNavigate()
	const router = useRouter()
	const ask = useRunAction("open_ask")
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
	const askAgent = useCallback(() => void ask.run({ open: true }), [ask.run])
	const closeRead = useCallback(() => onSearch({ read: undefined }), [onSearch])
	const [slotId, dishId] = search.read?.split(":") ?? []
	const read = slotId ? (
		<MealRead
			key={search.read}
			slotId={slotId}
			dishId={dishId}
			layout="pane"
			onClose={closeRead}
			back={desktop ? undefined : { label: "Plan", href: "/plan", go: closeRead }}
		/>
	) : undefined
	return (
		<ScreenFrame title="Plan">
			<ListDetail detail={read}>
				<PlanScreen {...{ search, onSearch, askAgent }} navigate={go} readBeside={desktop} />
			</ListDetail>
		</ScreenFrame>
	)
}
