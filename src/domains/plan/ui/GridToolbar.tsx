// The grid's toolbar (web prototype planGrid): how many days are planned and how far the window
// runs, "Plan ahead" (the agent's door, so it is never off screen), Today, Earlier and Later.
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { dayDate } from "../days"
import { usePlanHost } from "./context"

/** How many days are planned and how far the window runs, Plan ahead, and the paging. */
export function GridToolbar({
	planned,
	through,
	atStart,
	canLater,
	onToday,
	onEarlier,
	onLater,
}: {
	planned: number
	through: string
	atStart: boolean
	canLater: boolean
	onToday(): void
	onEarlier(): void
	onLater(): void
}) {
	const { askAgent } = usePlanHost()
	return (
		<div className="-mr-[7px] flex items-center gap-sm">
			<p className="text-subtitle text-label-secondary">
				<span className="tabular text-subtitle-strong text-label-primary">
					{planned === 1 ? "1 day planned" : `${planned} days planned`}
				</span>{" "}
				· today to {dayDate(through)}
			</p>
			<span className="grow" />
			{askAgent ? (
				<Button size="sm" variant="quiet" onClick={askAgent}>
					Plan ahead
				</Button>
			) : null}
			<Button size="sm" variant="quiet" disabled={atStart} onClick={onToday}>
				Today
			</Button>
			<Button
				size="icon-sm"
				variant="quiet"
				aria-label="Earlier days"
				disabled={atStart}
				onClick={onEarlier}
			>
				<Icon name="chevronLeft" />
			</Button>
			<Button
				size="icon-sm"
				variant="quiet"
				aria-label="Later days"
				disabled={!canLater}
				onClick={onLater}
			>
				<Icon name="chevronRight" />
			</Button>
		</div>
	)
}
