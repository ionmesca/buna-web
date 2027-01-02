// "Connect an agent" and the browser's history: a step into the panel is one Back can undo, and a way out of
// it goes back over the steps that led there, so Back never opens a panel that was closed or finished.
import { useNavigate, useRouter } from "@tanstack/react-router"
import { useCallback, useMemo } from "react"
import { backOnce, stepsBack } from "@/shell/scroll-place"

declare module "@tanstack/react-router" {
	interface HistoryState {
		/** What the panel showed in the entries right behind this one, nearest first; "" while closed. */
		steps?: string[]
	}
}

export function useConnectSteps() {
	const router = useRouter()
	const navigate = useNavigate()
	const goBack = useMemo(() => backOnce(router), [router])
	return useCallback(
		(connect: string | undefined, way: "in" | "out") => {
			const { state, search } = router.latestLocation
			const now = (search as { connect?: string }).connect ?? ""
			const to = connect ?? ""
			// A second press on the same way out, which has already led there.
			if (to === now) return
			const back = way === "out" ? stepsBack(state.steps, to) : 0
			if (back > 0) return void goBack(back)
			void navigate({
				to: "/settings/$section",
				params: { section: "agents" },
				search: { connect },
				// A link led straight into the panel: there is nothing behind to go back to.
				replace: way === "out",
				state: { steps: way === "out" ? state.steps : [now, ...(state.steps ?? [])] },
			})
		},
		[router, navigate, goBack],
	)
}
