// The end of the upcoming list, on a wide window and on a phone: one card that asks Buna to plan the
// days ahead. "Nothing planned after …" is said to screen readers only; on screen the ask stands alone.
import { cn } from "@/design-system/cn"
import { listItem } from "@/design-system/components/ListMotion"
import { StillLife } from "@/design-system/components/StillLife"
import { Icon } from "@/design-system/icons/Icon"
import { usePlanHost } from "./context"
import { READING } from "./layout"

/** Under the last day: one card that asks Buna to plan ahead, its calendar in a tile (the import
 *  note's shape: 20 px corners, 8 px in, a 12 px tile). */
export function PlanAheadNote({ after }: { after: string }) {
	const { askAgent } = usePlanHost()
	return (
		<div {...listItem("#plan-ahead")} className={cn("px-xl pt-xl pb-sm desktop:px-lg", READING)}>
			<span className="sr-only">Nothing planned after {after}</span>
			<button
				type="button"
				onClick={askAgent}
				className="press-scale flex w-full max-w-md cursor-pointer items-center gap-md rounded-[20px] bg-muted p-sm pr-lg text-left hover:bg-fill-hover"
			>
				<span className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-row bg-background">
					<StillLife name="calendar" className="w-24 shrink-0" />
				</span>
				<span className="flex-1 text-subtitle-strong text-label-primary">
					Ask Buna to plan ahead
				</span>
				<Icon name="chevronRight" size="sm" className="text-label-secondary" />
			</button>
		</div>
	)
}
