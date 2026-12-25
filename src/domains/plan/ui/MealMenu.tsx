// The meal menu: the verbs of the meal's state from rules.ts `mealMenu`, in native's three groups
// (what happens to the meal, its recipe, Remove). Two doors to the same rows: the ⋯ button, and a
// right-click or a long press anywhere on the meal, which opens from the pointer or the finger.
// Recoverable verbs run at once; Remove is undone from its toast, never confirmed (decision
// s3-remove-with-undo). Never the only home of a verb: the resolve sheet carries them all.
import { type ComponentProps, Fragment } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { Icon } from "@/design-system/icons/Icon"
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuIcon,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuTrigger,
} from "@/design-system/primitives/context-menu"
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuIcon,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/design-system/primitives/dropdown-menu"
import type { PlanMeal } from "../rows"
import { type MenuEntry, mealMenu } from "../rules"
import { usePlanHost } from "./context"

const BUTTON_MENU = {
	Item: DropdownMenuItem,
	Glyph: DropdownMenuIcon,
	Separator: DropdownMenuSeparator,
}
const POINTER_MENU = {
	Item: ContextMenuItem,
	Glyph: ContextMenuIcon,
	Separator: ContextMenuSeparator,
}

function Entries({
	row,
	parts: { Item, Glyph, Separator },
}: {
	row: PlanMeal
	parts: typeof BUTTON_MENU | typeof POINTER_MENU
}) {
	const host = usePlanHost()
	const choose = (entry: MenuEntry) => {
		if (entry.kind === "action") void host.run(entry.action, entry.input)
		else if (entry.kind === "swap") host.openSwap(row)
		else if (entry.kind === "move") host.openMove(row)
		else host.openRecipe(row)
	}
	return mealMenu(row, host.today).map((entry, index) => {
		const destructive = entry.kind === "action" && entry.destructive
		return (
			<Fragment key={entry.label}>
				{index > 0 && (destructive || entry.kind === "view") ? <Separator /> : null}
				<Item variant={destructive ? "destructive" : "default"} onClick={() => choose(entry)}>
					{entry.label}
					<Glyph>
						<Icon name={entry.icon} />
					</Glyph>
				</Item>
			</Fragment>
		)
	})
}

const useHasVerbs = (row: PlanMeal) => mealMenu(row, usePlanHost().today).length > 0

export interface MealMenuProps {
	row: PlanMeal
	/** The trigger's accessible name names the meal: a list has many of them. */
	label: string
	className?: string
}

/** The ⋯ button, on a pointer device's rows and cards. */
export function MealMenu({ row, label, className }: MealMenuProps) {
	if (!useHasVerbs(row)) return null
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<IconButton
						icon="more"
						size="desktop"
						aria-label={label}
						className={cn("text-label-secondary", className)}
					/>
				}
			/>
			<DropdownMenuContent align="end">
				<Entries row={row} parts={BUTTON_MENU} />
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

/** The meal itself, as a row or a card: a right-click or a long press on it opens its menu there. */
export function MealMenuArea({
	row,
	children,
	...props
}: { row: PlanMeal } & ComponentProps<typeof ContextMenuTrigger>) {
	return (
		<ContextMenu disabled={!useHasVerbs(row)}>
			<ContextMenuTrigger data-meal={row.key} {...props}>
				{children}
			</ContextMenuTrigger>
			<ContextMenuContent className="min-w-56">
				<Entries row={row} parts={POINTER_MENU} />
			</ContextMenuContent>
		</ContextMenu>
	)
}
