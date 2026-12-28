// The end of the upcoming list: the ask to plan the days ahead, a little under the last day. It comes once
// the Plan has looked all the way out, so it never stands where a later meal is about to land. "Nothing
// planned after …" is said to screen readers only.
import { cn } from "@/design-system/cn"
import { listItem } from "@/design-system/components/ListMotion"
import { Button } from "@/design-system/primitives/button"
import { usePlanHost } from "./context"
import { READING } from "./layout"

/** `after` is the last day of the list it ends and moves with. */
export function PlanAheadNote({ after }: { after: string }) {
	const { askAgent, ownAgent } = usePlanHost()
	return (
		<div
			{...listItem("#plan-ahead")}
			className={cn("flex flex-col items-center px-xl pt-xxl pb-sm", READING)}
		>
			<span className="sr-only">Nothing planned after {after}</span>
			{askAgent ? (
				<Button onClick={askAgent}>{ownAgent ? "Plan ahead" : "Ask Buna to plan ahead"}</Button>
			) : null}
		</div>
	)
}
