// The Week's filters (native meal-inbox filters): Meal and Status, only the values in view, OR
// within a group and AND across. The funnel says when filters apply; the choice lives in the URL
// (`?filter=`), so a filtered Plan is a link.
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/design-system/primitives/dropdown-menu"
import { mealTypeLabel, type PlanMeal, STATUS_WORD } from "../rows"
import { type FilterId, filterOptions } from "../rules"

export function PlanFilters({
	rows,
	value,
	onChange,
}: {
	/** The rows in view, before filtering: options come from what is there. */
	rows: PlanMeal[]
	value: FilterId[]
	onChange(next: FilterId[]): void
}) {
	const options = filterOptions(rows)
	const toggle = (id: FilterId, on: boolean) =>
		onChange(on ? [...value, id] : value.filter((v) => v !== id))
	const active = value.length > 0
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<IconButton
						icon="filter"
						glyph="md"
						filled={active}
						aria-label={active ? `Filters, ${value.length} applied` : "Filters"}
						className={cn("min-[700px]:size-(--icon-button)", !active && "text-label-secondary")}
					/>
				}
			/>
			<DropdownMenuContent align="end">
				<DropdownMenuGroup>
					<DropdownMenuLabel>Meal</DropdownMenuLabel>
					{options.slot.map((slot) => {
						const id = `slot:${slot}` as const
						return (
							<DropdownMenuCheckboxItem
								key={id}
								checked={value.includes(id)}
								onCheckedChange={(on) => toggle(id, on)}
							>
								{mealTypeLabel(slot)}
							</DropdownMenuCheckboxItem>
						)
					})}
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<DropdownMenuGroup>
					<DropdownMenuLabel>Status</DropdownMenuLabel>
					{options.status.map((status) => {
						const id = `status:${status}` as const
						return (
							<DropdownMenuCheckboxItem
								key={id}
								checked={value.includes(id)}
								onCheckedChange={(on) => toggle(id, on)}
							>
								{STATUS_WORD[status]}
							</DropdownMenuCheckboxItem>
						)
					})}
				</DropdownMenuGroup>
				{active ? (
					<>
						<DropdownMenuSeparator />
						<DropdownMenuItem onClick={() => onChange([])}>Clear filters</DropdownMenuItem>
					</>
				) : null}
			</DropdownMenuContent>
		</DropdownMenu>
	)
}
