// The end of the upcoming list, on a wide window and on a phone: a calendar standing on its own, well
// under the last day, and the ask to plan the days ahead. It comes once the Plan has looked all the
// way out, so it never stands where a later meal is about to land. "Nothing planned after …" is said
// to screen readers only.
import { cn } from "@/design-system/cn"
import { listItem } from "@/design-system/components/ListMotion"
import { StillLife } from "@/design-system/components/StillLife"
import { Button } from "@/design-system/primitives/button"
import { usePlanHost } from "./context"
import { READING } from "./layout"

/** `after` is the last day of the list it ends and moves with; without one it stands alone. */
export function PlanAheadNote({ after }: { after?: string }) {
	const { askAgent, ownAgent } = usePlanHost()
	return (
		<div
			{...(after ? listItem("#plan-ahead") : null)}
			className={cn("flex flex-col items-center gap-lg px-xl pt-18 pb-sm", READING)}
		>
			<StillLife name="calendar" className="w-36" />
			{after ? <span className="sr-only">Nothing planned after {after}</span> : null}
			{askAgent ? (
				<Button onClick={askAgent}>{ownAgent ? "Plan ahead" : "Ask Buna to plan ahead"}</Button>
			) : null}
		</div>
	)
}
