// The meal menu (native long-press accelerators, web "⋯" and right-click): the verbs of the
// meal's state from rules.ts `mealMenu`, View recipe, and Remove apart at the end. Recoverable
// verbs run at once; Remove is undone from its toast, never confirmed (decision s3-remove-with-undo).
// Never the only home of a verb: the resolve sheet carries them all.
import { Fragment } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuIcon,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/design-system/primitives/dropdown-menu"
import { recipeHref } from "../links"
import type { PlanMeal } from "../rows"
import { type MenuEntry, mealMenu } from "../rules"
import { usePlanHost } from "./context"

export interface MealMenuProps {
	row: PlanMeal
	open: boolean
	onOpenChange(open: boolean): void
	/** The trigger's accessible name names the meal: a list has many of them. */
	label: string
	className?: string
}

export function MealMenu({ row, open, onOpenChange, label, className }: MealMenuProps) {
	const host = usePlanHost()
	const entries = mealMenu(row, host.today)
	if (entries.length === 0) return null
	const choose = (entry: MenuEntry) => {
		if (entry.kind === "action") void host.run(entry.action, entry.input)
		else if (entry.kind === "swap") host.openSwap(row)
		else {
			const href = recipeHref(row)
			if (href) host.navigate(href)
		}
	}
	return (
		<DropdownMenu open={open} onOpenChange={onOpenChange}>
			<DropdownMenuTrigger
				aria-label={label}
				className={cn(
					"grid size-(--icon-button) shrink-0 cursor-pointer place-items-center rounded-full text-label-secondary",
					"hover:bg-fill-hover data-popup-open:bg-muted",
					className,
				)}
			>
				<Icon name="more" size="sm" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				{entries.map((entry) => {
					const destructive = entry.kind === "action" && entry.destructive
					return (
						<Fragment key={entry.label}>
							{destructive ? <DropdownMenuSeparator /> : null}
							<DropdownMenuItem
								variant={destructive ? "destructive" : "default"}
								onClick={() => choose(entry)}
							>
								{entry.label}
								<DropdownMenuIcon>
									<Icon name={entry.icon} />
								</DropdownMenuIcon>
							</DropdownMenuItem>
						</Fragment>
					)
				})}
			</DropdownMenuContent>
		</DropdownMenu>
	)
}
