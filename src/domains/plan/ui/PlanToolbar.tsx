// The desktop's controls at the end of the Plan's header: the calendar, the filters, and behind the ⋯
// what is done now and then. A phone has the calendar beside your picture, the rest behind the room's
// name (plan-options.ts).
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { IconButton } from "@/design-system/components/IconButton"
import type { PlanPlace } from "../search"
import { usePlanHost } from "./context"
import type { PlanFiltersProps } from "./filter-groups"
import { PlanFilters } from "./PlanFilters"

export function CalendarButton({
	on,
	round = false,
	onPress,
}: {
	on: boolean
	/** The phone's, at the top of the page. */
	round?: boolean
	onPress(): void
}) {
	return (
		<IconButton
			icon="plan"
			register={round ? "round" : "content"}
			size={round ? "touch" : "desktop"}
			aria-label="Calendar"
			active={on}
			filled={false}
			onClick={onPress}
			className={round ? undefined : "text-label-secondary aria-pressed:text-label-primary"}
		/>
	)
}

export function PlanToolbar({
	place,
	onCalendar,
	...filtering
}: PlanFiltersProps & { place: PlanPlace; onCalendar(): void }) {
	const host = usePlanHost()
	const { askAgent } = host
	return (
		// The last glyph, not its button's empty rim, ends on the page's edge over the rows' marks.
		<div data-end="tools" className="-mr-[7px] flex items-center gap-xs">
			<CalendarButton on={place === "calendar"} onPress={onCalendar} />
			{place === "history" ? null : <PlanFilters {...filtering} />}
			<AdaptiveMenu
				label="Plan"
				sections={[
					{
						rows: [
							...(askAgent
								? [{ label: "Plan ahead", icon: "sparkles" as const, onSelect: askAgent }]
								: []),
							{ label: "Add a meal", icon: "add" as const, onSelect: () => host.openAddMeal() },
						],
					},
				]}
				trigger={
					<IconButton
						icon="more"
						size="desktop"
						aria-label="More for the Plan"
						className="text-label-secondary"
					/>
				}
			/>
		</div>
	)
}
