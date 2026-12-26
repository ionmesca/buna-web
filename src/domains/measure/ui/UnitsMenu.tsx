// The one units control, which the Read page and Shopping both open (native UnitsDrawer): three
// choices, each saying what it buys you, and the spoons caveat under them. Picking applies at once
// and closes. The caller supplies the trigger.
import type { ReactElement } from "react"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { UNITS_NOTE, type UnitsLens, unitsLensOptions } from "../rules"

export interface UnitsMenuProps {
	/** "recipe" speaks of the recipe in front of you, "list" of every recipe behind a list. */
	scope: "recipe" | "list"
	lens: UnitsLens
	onPick(lens: UnitsLens): void
	/** Leave out "Original", for a recipe that is written in one system anyway. */
	oneSystem?: boolean
	/** The control that opens it. */
	trigger: ReactElement
	/** Desktop: the edge of the control the menu lines up with. */
	align?: "start" | "end"
}

export function UnitsMenu({ scope, lens, onPick, trigger, align, oneSystem }: UnitsMenuProps) {
	const rows = unitsLensOptions(scope)
		.filter((option) => !(oneSystem && option.lens === "original"))
		.map((option) => ({
			label: option.label,
			detail: option.detail,
			selected: option.lens === lens,
			onSelect: () => onPick(option.lens),
		}))
	return (
		<AdaptiveMenu
			label="Units"
			sections={[{ rows, note: UNITS_NOTE }]}
			trigger={trigger}
			align={align}
		/>
	)
}
