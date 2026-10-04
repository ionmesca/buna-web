import { createFileRoute, useRouter } from "@tanstack/react-router"
import { useCallback } from "react"
import { useRunAction } from "@/actions"
import { PlanScreen, planSearchSchema } from "@/domains/plan"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /plan?tab=history&view=grid&filter=&meal=<slotId>[:<dishId>]&sheet=add-meal&date=&slot= (S3).
export const Route = createFileRoute("/plan")({
	validateSearch: planSearchSchema,
	component: PlanRoute,
})

function PlanRoute() {
	const search = Route.useSearch()
	const navigate = Route.useNavigate()
	const router = useRouter()
	const ask = useRunAction("open_ask")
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
	return (
		<ScreenFrame title="Plan">
			<PlanScreen search={search} onSearch={onSearch} navigate={go} askAgent={askAgent} />
		</ScreenFrame>
	)
}
