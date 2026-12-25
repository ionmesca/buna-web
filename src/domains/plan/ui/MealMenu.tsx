// The meal menu: the verbs of the meal's state from rules.ts `mealMenu`, in native's three groups
// (what happens to the meal, its recipe, Remove). Two doors to the same rows: the ⋯ button, and a
// right-click or a long press anywhere on the meal, which opens from the pointer or the finger.
// Recoverable verbs run at once; Remove is undone from its toast, never confirmed (decision
// s3-remove-with-undo). Never the only home of a verb: the resolve sheet carries them all.
import { type ComponentProps, Fragment } from "react"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu, type MenuRow } from "@/design-system/components/AdaptiveMenu"
import { IconButton } from "@/design-system/components/IconButton"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuIcon,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuTrigger,
} from "@/design-system/primitives/context-menu"
import type { PlanMeal } from "../rows"
import { type MenuEntry, mealMenu } from "../rules"
import { usePlanHost } from "./context"

/** The verbs, each with the group it opens when it is not the first. */
function useVerbs(row: PlanMeal): Array<MenuRow & { icon: IconName; opensGroup: boolean }> {
	const host = usePlanHost()
	const choose = (entry: MenuEntry) => {
		if (entry.kind === "action") void host.run(entry.action, entry.input)
		else if (entry.kind === "swap") host.openSwap(row)
		else if (entry.kind === "move") host.openMove(row)
		else host.openRecipe(row)
	}
	return mealMenu(row, host.today).map((entry, index) => {
		const destructive = entry.kind === "action" && entry.destructive
		return {
			label: entry.label,
			icon: entry.icon,
			destructive,
			opensGroup: index > 0 && (destructive || entry.kind === "view"),
			onSelect: () => choose(entry),
		}
	})
}

export interface MealMenuProps {
	row: PlanMeal
	/** The trigger's accessible name names the meal: a list has many of them. */
	label: string
	className?: string
}

/** The ⋯ button, on a pointer device's rows and cards. */
export function MealMenu({ row, label, className }: MealMenuProps) {
	const verbs = useVerbs(row)
	const sections: Array<{ rows: MenuRow[] }> = []
	for (const { opensGroup, ...verb } of verbs) {
		if (opensGroup || !sections.length) sections.push({ rows: [] })
		sections.at(-1)?.rows.push(verb)
	}
	if (!sections.length) return null
	return (
		<AdaptiveMenu
			label={label}
			align="end"
			sections={sections}
			trigger={
				<IconButton
					icon="more"
					size="desktop"
					aria-label={label}
					className={cn("text-label-secondary", className)}
				/>
			}
		/>
	)
}

/** The meal itself, as a row or a card: a right-click or a long press on it opens its menu there. */
export function MealMenuArea({
	row,
	children,
	...props
}: { row: PlanMeal } & ComponentProps<typeof ContextMenuTrigger>) {
	const verbs = useVerbs(row)
	return (
		<ContextMenu disabled={!verbs.length}>
			<ContextMenuTrigger data-meal={row.key} {...props}>
				{children}
			</ContextMenuTrigger>
			<ContextMenuContent className="min-w-56">
				{verbs.map((verb) => (
					<Fragment key={verb.label}>
						{verb.opensGroup ? <ContextMenuSeparator /> : null}
						<ContextMenuItem
							variant={verb.destructive ? "destructive" : "default"}
							onClick={verb.onSelect}
						>
							{verb.label}
							<ContextMenuIcon>
								<Icon name={verb.icon} />
							</ContextMenuIcon>
						</ContextMenuItem>
					</Fragment>
				))}
			</ContextMenuContent>
		</ContextMenu>
	)
}
