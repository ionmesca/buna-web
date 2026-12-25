// The meal menu: the verbs of the meal's state from rules.ts `mealMenu`, in native's three groups
// (what happens to the meal, its recipe, Remove). Two doors to the same rows: the ⋯ button, and a
// right-click or a long press anywhere on the meal, which opens from the pointer or the finger (one
// menu for all of the Plan's meals; each says which it is with `mealArea`).
// Recoverable verbs run at once; Remove is undone from its toast, never confirmed (decision
// s3-remove-with-undo). Never the only home of a verb: the resolve sheet carries them all.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu, type MenuRow } from "@/design-system/components/AdaptiveMenu"
import { IconButton } from "@/design-system/components/IconButton"
import { PointerMenu } from "@/design-system/components/PointerMenu"
import type { PlanMeal } from "../rows"
import { type MenuEntry, mealMenu } from "../rules"
import { type PlanHost, usePlanHost } from "./context"

function choose(host: PlanHost, row: PlanMeal, entry: MenuEntry) {
	if (entry.kind === "action") void host.run(entry.action, entry.input)
	else if (entry.kind === "swap") host.openSwap(row)
	else if (entry.kind === "move") host.openMove(row)
	else host.openRecipe(row)
}

/** The verbs in their groups. */
function sectionsOf(host: PlanHost, row: PlanMeal) {
	const sections: Array<{ rows: MenuRow[] }> = []
	for (const entry of mealMenu(row, host.today)) {
		const destructive = entry.kind === "action" && entry.destructive
		if (destructive || entry.kind === "view" || !sections.length) sections.push({ rows: [] })
		sections.at(-1)?.rows.push({
			label: entry.label,
			icon: entry.icon,
			destructive,
			onSelect: () => choose(host, row, entry),
		})
	}
	return sections
}

export interface MealMenuProps {
	row: PlanMeal
	/** The trigger's accessible name names the meal: a list has many of them. */
	label: string
	className?: string
}

/** The ⋯ button, on a pointer device's rows and cards. */
export function MealMenu({ row, label, className }: MealMenuProps) {
	const sections = sectionsOf(usePlanHost(), row)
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
					className={cn("row-more text-label-secondary", className)}
				/>
			}
		/>
	)
}

/** Marks a meal's row or card as the thing its menu is for. */
export const mealArea = (row: PlanMeal) => ({ "data-meal": row.key, "data-menu-for": row.key })

/** Around everything that shows meals: a right-click or a long press on one opens its menu there. */
export function MealMenus({ rows, children }: { rows: PlanMeal[]; children: ReactNode }) {
	const host = usePlanHost()
	const sectionsFor = (key: string) => {
		const row = rows.find((each) => each.key === key)
		return row ? sectionsOf(host, row) : []
	}
	return <PointerMenu sectionsFor={sectionsFor}>{children}</PointerMenu>
}
