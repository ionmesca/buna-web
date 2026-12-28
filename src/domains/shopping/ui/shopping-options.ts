// What the list can do, behind the room's name on a phone: clear what is checked, how it is grouped, and the
// units. The desktop has the same three in its header (Controls.tsx).
import type { MenuSection } from "@/design-system/components/AdaptiveMenu"
import { UNITS_NOTE, type UnitsLens, unitsLensOptions } from "@/domains/measure"
import type { Grouping } from "../rules"
import { clearLabel, GROUPINGS } from "./Controls"

export function shoppingOptions({
	grouping,
	onGrouping,
	lens,
	onLens,
	checked,
	onClear,
}: {
	grouping: Grouping
	onGrouping(grouping: Grouping): void
	lens: UnitsLens
	onLens(lens: UnitsLens): void
	checked: number
	onClear(): void
}): MenuSection[] {
	return [
		...(checked > 0
			? [{ rows: [{ label: clearLabel(checked), icon: "clear", onSelect: onClear } as const] }]
			: []),
		{
			label: "Group by",
			rows: GROUPINGS.map(({ value, short, icon }) => ({
				label: short,
				icon,
				selected: value === grouping,
				onSelect: () => onGrouping(value),
			})),
		},
		{
			label: "Units",
			note: UNITS_NOTE,
			rows: unitsLensOptions("list").map((option) => ({
				label: option.label,
				sign: option.glyph,
				selected: option.lens === lens,
				onSelect: () => onLens(option.lens),
			})),
		},
	]
}
